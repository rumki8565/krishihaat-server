import { Schema, Types, model } from "mongoose";
import { CROP_CATEGORIES, CropCategory } from "../../utils/constants";

export interface ICrop {
  _id: Types.ObjectId;
  name: string;
  category: CropCategory;
  image: string;
  season: string;
  description: string;
  isActive: boolean;
  createdAt: Date;
}

const cropSchema = new Schema<ICrop>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    category: { type: String, enum: [...CROP_CATEGORIES], required: true },
    image: { type: String, required: true },
    season: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  {
    collection: "crops",
    timestamps: { createdAt: true, updatedAt: false },
  },
);

export const Crop = model<ICrop>("Crop", cropSchema);
