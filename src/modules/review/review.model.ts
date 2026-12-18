import { Schema, Types, model } from "mongoose";

export interface IReview {
  _id: Types.ObjectId;
  orderId: Types.ObjectId;
  batchId: Types.ObjectId;
  operatorEmail: string;
  farmName: string;
  buyerEmail: string;
  buyerName: string;
  rating: number;
  comment: string;
  createdAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      unique: true,
    },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true },
    operatorEmail: { type: String, required: true, lowercase: true },
    farmName: { type: String, required: true },
    buyerEmail: { type: String, required: true, lowercase: true },
    buyerName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 300,
    },
  },
  {
    collection: "reviews",
    timestamps: { createdAt: true, updatedAt: false },
  },
);

reviewSchema.index({ batchId: 1, createdAt: -1 });
reviewSchema.index({ operatorEmail: 1 });
reviewSchema.index({ buyerEmail: 1 });

export const Review = model<IReview>("Review", reviewSchema);
