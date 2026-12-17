import { isValidObjectId } from "mongoose";
import { HttpError } from "./httpError";

export function assertValidId(id: string): string {
  if (!isValidObjectId(id)) {
    throw new HttpError(400, "Invalid id");
  }
  return id;
}
