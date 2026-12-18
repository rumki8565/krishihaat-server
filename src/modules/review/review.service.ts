import { isValidObjectId } from "mongoose";
import { IReview, Review } from "./review.model";
import { IOrder, Order } from "../order/order.model";
import { Batch } from "../batch/batch.model";
import { HttpError } from "../../utils/httpError";
import { CreateReviewPayload } from "./review.validation";

export interface RatingSummary {
  average: number;
  count: number;
}

const EMPTY_RATING: RatingSummary = { average: 0, count: 0 };

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === 11000
  );
}

// average rating of each farm (grouped by the operator's email)
export async function getFarmRatings(
  operatorEmails: string[],
): Promise<Map<string, RatingSummary>> {
  const result = new Map<string, RatingSummary>();
  if (operatorEmails.length === 0) {
    return result;
  }

  const rows = await Review.aggregate<{
    _id: string;
    average: number;
    count: number;
  }>([
    { $match: { operatorEmail: { $in: operatorEmails } } },
    {
      $group: {
        _id: "$operatorEmail",
        average: { $avg: "$rating" },
        count: { $sum: 1 },
      },
    },
  ]);

  for (const row of rows) {
    result.set(row._id, { average: roundOne(row.average), count: row.count });
  }
  return result;
}

export function ratingOrEmpty(
  ratings: Map<string, RatingSummary>,
  operatorEmail: string,
): RatingSummary {
  return ratings.get(operatorEmail) ?? EMPTY_RATING;
}

export async function createReview(
  buyer: { email: string; name: string },
  payload: CreateReviewPayload,
): Promise<IReview> {
  if (!isValidObjectId(payload.orderId)) {
    throw new HttpError(404, "Order not found");
  }

  // the order must belong to the logged-in buyer (the email comes from the token)
  const order: IOrder | null = await Order.findOne({
    _id: payload.orderId,
    buyerEmail: buyer.email,
  })
    .lean<IOrder>()
    .exec();
  if (!order) {
    throw new HttpError(404, "Order not found");
  }
  if (order.status !== "delivered") {
    throw new HttpError(
      409,
      "You can review an order only after it has been delivered",
    );
  }

  try {
    const created = await Review.create({
      orderId: order._id,
      batchId: order.batchId,
      operatorEmail: order.operatorEmail,
      farmName: order.farmName,
      buyerEmail: buyer.email,
      buyerName: buyer.name,
      rating: payload.rating,
      comment: payload.comment,
    });
    return created.toObject();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new HttpError(409, "You have already reviewed this order");
    }
    throw error;
  }
}

export function listMyReviews(buyerEmail: string): Promise<IReview[]> {
  return Review.find({ buyerEmail })
    .sort({ createdAt: -1 })
    .lean<IReview[]>()
    .exec();
}

export interface BatchReviewsResult {
  reviews: IReview[];
  farmRating: RatingSummary;
}

export async function listBatchReviews(
  batchId: string,
): Promise<BatchReviewsResult> {
  if (!isValidObjectId(batchId)) {
    throw new HttpError(404, "Batch not found");
  }
  const batch = await Batch.findById(batchId)
    .select("operatorEmail")
    .lean<{ operatorEmail: string }>()
    .exec();
  if (!batch) {
    throw new HttpError(404, "Batch not found");
  }

  const [reviews, ratings] = await Promise.all([
    Review.find({ batchId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean<IReview[]>()
      .exec(),
    getFarmRatings([batch.operatorEmail]),
  ]);

  return { reviews, farmRating: ratingOrEmpty(ratings, batch.operatorEmail) };
}
