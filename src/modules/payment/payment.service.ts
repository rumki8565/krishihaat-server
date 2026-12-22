import { IPayment, Payment } from "./payment.model";
import { IOrder, Order } from "../order/order.model";
import { Batch, IBatch } from "../batch/batch.model";
import { env } from "../../config/env";
import { HttpError } from "../../utils/httpError";
import { PaymentRecordStatus } from "../../utils/constants";
import {
  readPaymentIntent,
  retrieveCheckoutSession,
  toMinorUnits,
} from "./stripe.service";
import type Stripe from "stripe";

export function listMyPayments(buyerEmail: string): Promise<IPayment[]> {
  return Payment.find({ buyerEmail })
    .sort({ createdAt: -1 })
    .lean<IPayment[]>()
    .exec();
}

export type PaymentResult =
  | "confirmed"
  | "sold_out"
  | "failed"
  | "cancelled"
  | "pending";

export interface PaymentOutcome {
  result: PaymentResult;
  tranId: string;
  batchId: string;
}

function outcomeOf(order: IOrder, result: PaymentResult): PaymentOutcome {
  return { result, tranId: order.tranId, batchId: String(order.batchId) };
}

// the order is always looked up with the buyer's email from the token
async function findOwnOrder(
  tranId: string,
  buyerEmail: string,
): Promise<IOrder> {
  const order: IOrder | null = await Order.findOne({ tranId, buyerEmail })
    .lean<IOrder>()
    .exec();
  if (!order) {
    throw new HttpError(404, "Order not found");
  }
  return order;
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

// marks a never-paid order as failed and writes ONE record, even if called twice
async function recordNotPaid(
  order: IOrder,
  status: "FAILED" | "CANCELLED",
): Promise<void> {
  const changed = await Order.updateOne(
    { _id: order._id, paymentStatus: "unpaid", status: "pending" },
    { $set: { status: "failed" } },
  );
  if (changed.modifiedCount > 0) {
    await savePaymentRecord(order, status, {});
  }
}

// an order whose payment was just claimed but is not finished yet (the stock update is running)
function isMidFlight(order: IOrder): boolean {
  return (
    order.paymentStatus === "paid" &&
    (order.status === "pending" || order.status === "failed")
  );
}

// waits a moment for a request that is still finishing the same order, then reports the real result
async function settledOutcome(order: IOrder): Promise<PaymentOutcome> {
  let latest: IOrder = order;
  for (let attempt = 0; attempt < 10 && isMidFlight(latest); attempt += 1) {
    await new Promise<void>((resolve) => setTimeout(resolve, 300));
    latest = (await Order.findById(order._id).lean<IOrder>().exec()) ?? latest;
  }
  return outcomeOf(
    latest,
    latest.paymentStatus === "refund_pending" ? "sold_out" : "confirmed",
  );
}

// the shared core: checks a Stripe session against its order and updates everything exactly once
async function processSession(
  order: IOrder,
  session: Stripe.Checkout.Session,
): Promise<PaymentOutcome> {
  // already handled (a refresh, a double click, or the webhook came first)
  if (order.paymentStatus !== "unpaid") {
    return settledOutcome(order);
  }

  if (session.status === "expired") {
    await recordNotPaid(order, "FAILED");
    return outcomeOf(order, "failed");
  }
  if (session.payment_status !== "paid") {
    return outcomeOf(order, "pending");
  }

  // the paid session must match this order exactly
  const matches: boolean =
    session.metadata?.tranId === order.tranId &&
    session.currency === env.STRIPE_CURRENCY &&
    session.amount_total === toMinorUnits(order.totalAmount);
  if (!matches) {
    await recordNotPaid(order, "FAILED");
    return outcomeOf(order, "failed");
  }

  // claim the order exactly once, so two requests can never both reduce the stock
  const claimed: IOrder | null = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: "unpaid" },
    { $set: { paymentStatus: "paid" } },
    { new: true },
  )
    .lean<IOrder>()
    .exec();

  if (!claimed) {
    const latest: IOrder | null = await Order.findById(order._id)
      .lean<IOrder>()
      .exec();
    return settledOutcome(latest ?? order);
  }

  // keep the VALID record (also needed if a refund is due)
  const intent = readPaymentIntent(session);
  await savePaymentRecord(order, "VALID", {
    valId: intent.id,
    cardType: intent.cardType,
  });

  // ONE atomic, conditional update: availableKg can never go below 0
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
    return outcomeOf(order, "sold_out");
  }

  await Order.updateOne({ _id: order._id }, { $set: { status: "confirmed" } });
  return outcomeOf(order, "confirmed");
}

// called by the client's /payment/success page
export async function confirmCheckout(
  buyerEmail: string,
  sessionId: string,
): Promise<PaymentOutcome> {
  // ask Stripe itself, never trust the browser
  const session = await retrieveCheckoutSession(sessionId);
  const order: IOrder = await findOwnOrder(
    session.metadata?.tranId ?? "",
    buyerEmail,
  );
  return processSession(order, session);
}

// called by the Stripe webhook (the signature was already checked)
export async function confirmFromWebhook(
  sessionId: string,
): Promise<PaymentOutcome | null> {
  const session = await retrieveCheckoutSession(sessionId);
  const order: IOrder | null = await Order.findOne({
    tranId: session.metadata?.tranId ?? "",
  })
    .lean<IOrder>()
    .exec();
  if (!order) {
    return null;
  }
  return processSession(order, session);
}

// called by the client's /payment/cancel page
export async function cancelPayment(
  buyerEmail: string,
  tranId: string,
): Promise<PaymentOutcome> {
  const order: IOrder = await findOwnOrder(tranId, buyerEmail);

  // a paid order is never downgraded by a late cancel call
  if (order.paymentStatus === "paid") {
    return outcomeOf(order, "confirmed");
  }
  if (order.paymentStatus === "refund_pending") {
    return outcomeOf(order, "sold_out");
  }

  await recordNotPaid(order, "CANCELLED");
  return outcomeOf(order, "cancelled");
}
