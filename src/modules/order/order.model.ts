import { Schema, Types, model } from "mongoose";
import {
  ORDER_PAYMENT_STATUSES,
  ORDER_STATUSES,
  OrderPaymentStatus,
  OrderStatus,
} from "../../utils/constants";

export interface IOrder {
  _id: Types.ObjectId;
  batchId: Types.ObjectId;
  batchTitle: string;
  cropName: string;
  image: string;
  harvestDate: Date;
  operatorEmail: string;
  farmName: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  deliveryAddress: string;
  deliveryDistrict: string;
  quantityKg: number;
  pricePerKg: number;
  deliveryCharge: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  tranId: string;
  createdAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true },
    batchTitle: { type: String, required: true },
    cropName: { type: String, required: true },
    image: { type: String, required: true },
    harvestDate: { type: Date, required: true },
    operatorEmail: { type: String, required: true, lowercase: true },
    farmName: { type: String, required: true },
    buyerName: { type: String, required: true },
    buyerEmail: { type: String, required: true, lowercase: true },
    buyerPhone: { type: String, required: true },
    deliveryAddress: { type: String, required: true },
    deliveryDistrict: { type: String, required: true },
    quantityKg: { type: Number, required: true, min: 1 },
    pricePerKg: { type: Number, required: true, min: 1 },
    deliveryCharge: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 1 },
    status: { type: String, enum: [...ORDER_STATUSES], default: "pending" },
    paymentStatus: {
      type: String,
      enum: [...ORDER_PAYMENT_STATUSES],
      default: "unpaid",
    },
    tranId: { type: String, required: true, unique: true },
  },
  {
    collection: "orders",
    timestamps: { createdAt: true, updatedAt: false },
  },
);

orderSchema.index({ buyerEmail: 1, createdAt: -1 });
orderSchema.index({ batchId: 1 });
orderSchema.index({ operatorEmail: 1 });

export const Order = model<IOrder>("Order", orderSchema);
