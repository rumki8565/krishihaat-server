import { Schema, Types, model } from "mongoose";
import {
  PAYMENT_RECORD_STATUSES,
  PaymentRecordStatus,
} from "../../utils/constants";

export interface IPayment {
  _id: Types.ObjectId;
  orderId: Types.ObjectId;
  batchId: Types.ObjectId;
  tranId: string;
  valId?: string;
  amount: number;
  currency: string;
  status: PaymentRecordStatus;
  cardType?: string;
  buyerEmail: string;
  operatorEmail: string;
  cropName: string;
  createdAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true },
    tranId: { type: String, required: true },
    valId: { type: String },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "BDT" },
    status: {
      type: String,
      enum: [...PAYMENT_RECORD_STATUSES],
      required: true,
    },
    cardType: { type: String },
    buyerEmail: { type: String, required: true, lowercase: true },
    operatorEmail: { type: String, required: true, lowercase: true },
    cropName: { type: String, required: true },
  },
  {
    collection: "payments",
    timestamps: { createdAt: true, updatedAt: false },
  },
);

paymentSchema.index({ tranId: 1 });
paymentSchema.index({ buyerEmail: 1, createdAt: -1 });
paymentSchema.index({ operatorEmail: 1 });
paymentSchema.index({ orderId: 1 });

export const Payment = model<IPayment>("Payment", paymentSchema);
