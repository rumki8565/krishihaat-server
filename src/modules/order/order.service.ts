import { randomBytes } from "crypto";
import { QueryFilter, isValidObjectId } from "mongoose";
import { IOrder, Order } from "./order.model";
import { Batch, IBatch } from "../batch/batch.model";
import { IUser } from "../user/user.model";
import { createCheckoutSession } from "../payment/stripe.service";
import { HttpError } from "../../utils/httpError";
import { OrderStatus } from "../../utils/constants";
import { CreateOrderPayload } from "./order.validation";

function generateTranId(): string {
  return `KH-${Date.now()}-${randomBytes(4).toString("hex")}`;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface CreateOrderResult {
  order: IOrder;
  gatewayUrl: string;
}

export async function createOrder(
  buyer: IUser,
  payload: CreateOrderPayload,
): Promise<CreateOrderResult> {
  if (!isValidObjectId(payload.batchId)) {
    throw new HttpError(404, "Batch not found");
  }
  const batch: IBatch | null = await Batch.findById(payload.batchId)
    .lean<IBatch>()
    .exec();
  if (!batch) {
    throw new HttpError(404, "Batch not found");
  }

  // business rules (all checked on the server)
  if (batch.status !== "open") {
    throw new HttpError(409, "This batch is not open for orders");
  }
  if (batch.harvestDate.getTime() <= Date.now()) {
    throw new HttpError(
      409,
      "The harvest date of this batch has passed. Orders are closed.",
    );
  }
  if (batch.availableKg <= 0) {
    throw new HttpError(409, "This batch is sold out");
  }
  if (payload.quantityKg < batch.minOrderKg) {
    throw new HttpError(400, `Minimum order is ${batch.minOrderKg} kg`);
  }
  if (payload.quantityKg > batch.availableKg) {
    throw new HttpError(400, `Only ${batch.availableKg} kg is available`);
  }

  // the total is always calculated here, never taken from the client
  const totalAmount: number = roundMoney(
    payload.quantityKg * batch.pricePerKg + batch.deliveryCharge,
  );

  const created = await Order.create({
    batchId: batch._id,
    batchTitle: batch.title,
    cropName: batch.cropName,
    image: batch.image,
    harvestDate: batch.harvestDate,
    operatorEmail: batch.operatorEmail,
    farmName: batch.farmName,
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    buyerPhone: payload.buyerPhone,
    deliveryAddress: payload.deliveryAddress,
    deliveryDistrict: payload.deliveryDistrict,
    quantityKg: payload.quantityKg,
    pricePerKg: batch.pricePerKg,
    deliveryCharge: batch.deliveryCharge,
    totalAmount,
    status: "pending",
    paymentStatus: "unpaid",
    tranId: generateTranId(),
  });
  const order: IOrder = created.toObject();

  try {
    const gatewayUrl: string = await createCheckoutSession({
      tranId: order.tranId,
      orderId: String(order._id),
      batchId: String(order.batchId),
      amountBdt: order.totalAmount,
      buyerEmail: order.buyerEmail,
      productName: batch.title,
      description: `${order.quantityKg} kg at ${order.pricePerKg} BDT/kg + ${order.deliveryCharge} BDT delivery`,
    });
    return { order, gatewayUrl };
  } catch (error) {
    // the payment page could not be created: this order can never be paid
    await Order.updateOne({ _id: order._id }, { $set: { status: "failed" } });
    throw error;
  }
}

// pending (never-paid) orders are hidden; only real orders show in "My Orders"
export function listMyOrders(
  buyerEmail: string,
  status: OrderStatus | undefined,
): Promise<IOrder[]> {
  const filter: QueryFilter<IOrder> = { buyerEmail };
  if (status !== undefined) {
    filter.status = status;
  } else {
    filter.status = { $ne: "pending" };
  }
  return Order.find(filter).sort({ createdAt: -1 }).lean<IOrder[]>().exec();
}

export async function getMyOrderByTranId(
  buyerEmail: string,
  tranId: string,
): Promise<IOrder> {
  const order: IOrder | null = await Order.findOne({ tranId, buyerEmail })
    .lean<IOrder>()
    .exec();
  if (!order) {
    throw new HttpError(404, "Order not found");
  }
  return order;
}
