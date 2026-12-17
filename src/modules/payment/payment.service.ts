import { IPayment, Payment } from "./payment.model";
import { IOrder, Order } from "../order/order.model";
import { Batch, IBatch } from "../batch/batch.model";
import {
  SslValidationResponse,
  validateSslPayment,
} from "./sslcommerz.service";
import { PaymentRecordStatus } from "../../utils/constants";

export function listMyPayments(buyerEmail: string): Promise<IPayment[]> {
  return Payment.find({ buyerEmail })
    .sort({ createdAt: -1 })
    .lean<IPayment[]>()
    .exec();
}

// what the controller needs to build the redirect
export interface PaymentOutcome {
  kind: "confirmed" | "sold_out" | "failed" | "cancelled" | "unknown";
  tranId: string;
  batchId?: string;
}

interface GatewayCallbackBody {
  tran_id?: string;
  val_id?: string;
  card_type?: string;
}

function toGatewayBody(body: unknown): GatewayCallbackBody {
  if (typeof body !== "object" || body === null) {
    return {};
  }
  const source = body as Record<string, unknown>;
  const read = (key: string): string | undefined =>
    typeof source[key] === "string" ? (source[key] as string) : undefined;
  return {
    tran_id: read("tran_id"),
    val_id: read("val_id"),
    card_type: read("card_type"),
  };
}

function savePaymentRecord(
  order: IOrder,
  status: PaymentRecordStatus,
  extra: { valId?: string; cardType?: string },
): Promise<unknown> {
  return Payment.create({
    orderId: order._id,
    batchId: order.batchId,
    tranId: order.tranId,
    valId: extra.valId,
    amount: order.totalAmount,
    currency: "BDT",
    status,
    cardType: extra.cardType,
    buyerEmail: order.buyerEmail,
    operatorEmail: order.operatorEmail,
    cropName: order.cropName,
  });
}

function sameAmount(
  gatewayAmount: string | undefined,
  orderAmount: number,
): boolean {
  if (gatewayAmount === undefined) {
    return false;
  }
  return Math.abs(Number(gatewayAmount) - orderAmount) < 0.01;
}

export async function handleSuccess(rawBody: unknown): Promise<PaymentOutcome> {
  const body = toGatewayBody(rawBody);
  const tranId: string = body.tran_id ?? "";

  const order: IOrder | null = await Order.findOne({ tranId })
    .lean<IOrder>()
    .exec();
  if (!order) {
    return { kind: "unknown", tranId };
  }
  const batchId: string = String(order.batchId);

  // already processed (the gateway can call twice, the buyer can refresh)
  if (order.paymentStatus === "paid") {
    return { kind: "confirmed", tranId, batchId };
  }
  if (order.paymentStatus === "refund_pending") {
    return { kind: "sold_out", tranId, batchId };
  }

  // 1. validate with the SSLCommerz Validation API
  let validation: SslValidationResponse | null = null;
  if (body.val_id) {
    validation = await validateSslPayment(body.val_id);
  }

  const isValid: boolean =
    validation !== null &&
    (validation.status === "VALID" || validation.status === "VALIDATED") &&
    validation.tran_id === order.tranId &&
    sameAmount(validation.amount, order.totalAmount) &&
    (validation.currency === undefined || validation.currency === "BDT");

  if (!isValid || validation === null) {
    // never trust the browser: an unverified payment is a failed one
    await Order.updateOne(
      { _id: order._id, paymentStatus: "unpaid" },
      { $set: { status: "failed" } },
    );
    await savePaymentRecord(order, "FAILED", {
      valId: body.val_id,
      cardType: body.card_type,
    });
    return { kind: "failed", tranId, batchId };
  }

  // 2. claim the order exactly once, so two callbacks can never both reduce the stock
  const claimed: IOrder | null = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: "unpaid" },
    { $set: { paymentStatus: "paid" } },
    { new: true },
  )
    .lean<IOrder>()
    .exec();

  if (!claimed) {
    // another request already handled it
    const latest: IOrder | null = await Order.findById(order._id)
      .lean<IOrder>()
      .exec();
    return {
      kind:
        latest?.paymentStatus === "refund_pending" ? "sold_out" : "confirmed",
      tranId,
      batchId,
    };
  }

  // 3. keep the VALID record (also needed if a refund is due)
  await savePaymentRecord(order, "VALID", {
    valId: validation.val_id ?? body.val_id,
    cardType: validation.card_type ?? body.card_type,
  });

  // 4. ONE atomic, conditional update: availableKg can never go below 0
  const updated: IBatch | null = await Batch.findOneAndUpdate(
    {
      _id: order.batchId,
      status: "open",
      availableKg: { $gte: order.quantityKg },
    },
    { $inc: { availableKg: -order.quantityKg } },
    { new: true },
  )
    .lean<IBatch>()
    .exec();

  if (!updated) {
    // the kg is gone (or the batch was cancelled): refund pending
    await Order.updateOne(
      { _id: order._id },
      { $set: { status: "cancelled", paymentStatus: "refund_pending" } },
    );
    return { kind: "sold_out", tranId, batchId };
  }

  await Order.updateOne({ _id: order._id }, { $set: { status: "confirmed" } });
  return { kind: "confirmed", tranId, batchId };
}

async function handleNotPaid(
  rawBody: unknown,
  recordStatus: "FAILED" | "CANCELLED",
): Promise<PaymentOutcome> {
  const body = toGatewayBody(rawBody);
  const tranId: string = body.tran_id ?? "";
  const failKind = recordStatus === "FAILED" ? "failed" : "cancelled";

  const order: IOrder | null = await Order.findOne({ tranId })
    .lean<IOrder>()
    .exec();
  if (!order) {
    return { kind: "unknown", tranId };
  }
  const batchId: string = String(order.batchId);

  // a paid order is never downgraded by a late fail / cancel call
  const changed = await Order.updateOne(
    {
      _id: order._id,
      paymentStatus: "unpaid",
      status: { $in: ["pending", "failed"] },
    },
    { $set: { status: "failed" } },
  );
  if (changed.matchedCount > 0 && order.status === "pending") {
    await savePaymentRecord(order, recordStatus, { cardType: body.card_type });
  }
  return { kind: failKind, tranId, batchId };
}

export function handleFail(rawBody: unknown): Promise<PaymentOutcome> {
  return handleNotPaid(rawBody, "FAILED");
}

export function handleCancel(rawBody: unknown): Promise<PaymentOutcome> {
  return handleNotPaid(rawBody, "CANCELLED");
}
