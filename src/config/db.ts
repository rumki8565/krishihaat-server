import mongoose from "mongoose";
import { env } from "./env";

let cached: Promise<typeof mongoose> | null = null;

export function connectDB(): Promise<typeof mongoose> {
  if (!cached) {
    cached = mongoose
      .connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 })
      .catch((error: Error): never => {
        cached = null; // a failed connection must not be remembered
        throw error;
      });
  }
  return cached;
}
