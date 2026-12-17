import { Schema, Types, model } from "mongoose";
import {
  BATCH_STATUSES,
  BatchStatus,
  CROP_CATEGORIES,
  CropCategory,
} from "../../utils/constants";

export interface IBatch {
  _id: Types.ObjectId;
  cropId: Types.ObjectId;
  cropName: string;
  category: CropCategory;
  title: string;
  description: string;
  image: string;
  district: string;
  harvestDate: Date;
  totalKg: number;
  availableKg: number;
  pricePerKg: number;
  minOrderKg: number;
  deliveryCharge: number;
  status: BatchStatus;
  operatorName: string;
  operatorEmail: string;
  farmName: string;
  createdAt: Date;
}

const batchSchema = new Schema<IBatch>(
  {
    cropId: { type: Schema.Types.ObjectId, ref: "Crop", required: true },
    cropName: { type: String, required: true },
    category: { type: String, enum: [...CROP_CATEGORIES], required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    image: { type: String, required: true },
    district: { type: String, required: true },
    harvestDate: { type: Date, required: true },
    totalKg: { type: Number, required: true, min: 1 },
    availableKg: { type: Number, required: true, min: 0 },
    pricePerKg: { type: Number, required: true, min: 1 },
    minOrderKg: { type: Number, required: true, min: 1 },
    deliveryCharge: { type: Number, required: true, min: 0 },
    status: { type: String, enum: [...BATCH_STATUSES], default: "open" },
    operatorName: { type: String, required: true },
    operatorEmail: { type: String, required: true, lowercase: true },
    farmName: { type: String, required: true },
  },
  {
    collection: "batches",
    timestamps: { createdAt: true, updatedAt: false },
  },
);

batchSchema.index({ status: 1, createdAt: -1 });
batchSchema.index({ operatorEmail: 1 });
batchSchema.index({ cropId: 1 });
batchSchema.index({ district: 1, category: 1 });

export const Batch = model<IBatch>("Batch", batchSchema);
