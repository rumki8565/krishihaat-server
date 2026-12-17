import { Schema, Types, model } from "mongoose";
import { USER_ROLES, UserRole } from "../../utils/constants";

export interface IUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  image?: string;
  role: UserRole;
  phone?: string;
  district?: string;
  address?: string;
  farmName?: string;
  isVerified: boolean;
  createdAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    image: { type: String },
    role: { type: String, enum: [...USER_ROLES], default: "user" },
    phone: { type: String },
    district: { type: String },
    address: { type: String },
    farmName: { type: String },
    isVerified: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  {
    collection: "user", // BetterAuth's collection
    strict: false, // keep BetterAuth's own fields (emailVerified, updatedAt, ...)
  },
);

export const User = model<IUser>("User", userSchema);
