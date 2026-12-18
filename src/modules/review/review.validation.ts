import { HttpError } from "../../utils/httpError";

export interface CreateReviewPayload {
  orderId: string;
  rating: number;
  comment: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseCreateReview(body: unknown): CreateReviewPayload {
  if (!isRecord(body)) {
    throw new HttpError(400, "Invalid request body");
  }

  const orderId: unknown = body.orderId;
  if (typeof orderId !== "string" || orderId.trim().length === 0) {
    throw new HttpError(400, "orderId is required");
  }

  const rating: unknown = body.rating;
  if (
    typeof rating !== "number" ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  ) {
    throw new HttpError(400, "rating must be a whole number from 1 to 5");
  }

  const comment: unknown = body.comment;
  if (typeof comment !== "string") {
    throw new HttpError(400, "comment is required");
  }
  const trimmed: string = comment.trim();
  if (trimmed.length < 3 || trimmed.length > 300) {
    throw new HttpError(400, "comment must be between 3 and 300 characters");
  }

  return { orderId: orderId.trim(), rating, comment: trimmed };
}
