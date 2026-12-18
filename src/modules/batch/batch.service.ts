import { PipelineStage, QueryFilter, isValidObjectId } from "mongoose";
import { Batch, IBatch } from "./batch.model";
import { Crop, ICrop } from "../crop/crop.model";
import { IOrder, Order } from "../order/order.model";
import { Payment } from "../payment/payment.model";
import { IUser } from "../user/user.model";
import { HttpError } from "../../utils/httpError";
import { BatchStatus } from "../../utils/constants";
import {
  BatchListQuery,
  BatchSort,
  CreateBatchPayload,
  UpdateBatchPayload,
} from "./batch.validation";
import {
  RatingSummary,
  getFarmRatings,
  ratingOrEmpty,
} from "../review/review.service";

// who may move a batch to which status (Batch Status Rules from the brief)
const ALLOWED_TRANSITIONS: Record<BatchStatus, BatchStatus[]> = {
  open: ["dispatched", "cancelled"],
  dispatched: ["delivered"],
  delivered: [],
  cancelled: [],
};

async function findOwnBatch(
  operatorEmail: string,
  id: string,
): Promise<IBatch> {
  const batch: IBatch | null = await Batch.findOne({ _id: id, operatorEmail })
    .lean<IBatch>()
    .exec();
  if (!batch) {
    throw new HttpError(404, "Batch not found");
  }
  return batch;
}

export async function createBatch(
  operator: IUser,
  payload: CreateBatchPayload,
): Promise<IBatch> {
  if (!isValidObjectId(payload.cropId)) {
    throw new HttpError(400, "Invalid cropId");
  }
  const crop: ICrop | null = await Crop.findById(payload.cropId)
    .lean<ICrop>()
    .exec();
  if (!crop) {
    throw new HttpError(404, "Crop not found");
  }
  if (!crop.isActive) {
    throw new HttpError(
      400,
      "This crop is inactive and cannot be used for new batches",
    );
  }
  if (payload.harvestDate.getTime() <= Date.now()) {
    throw new HttpError(400, "Harvest date must be a future date");
  }
  if (!operator.farmName) {
    throw new HttpError(400, "Please add your farm name in your profile first");
  }

  const { cropId: _cropId, ...fields } = payload;

  const created = await Batch.create({
    ...fields,
    cropId: crop._id,
    cropName: crop.name,
    category: crop.category,
    availableKg: payload.totalKg,
    status: "open",
    operatorName: operator.name,
    operatorEmail: operator.email,
    farmName: operator.farmName,
  });

  return created.toObject();
}

export async function updateBatch(
  operatorEmail: string,
  id: string,
  payload: UpdateBatchPayload,
): Promise<IBatch> {
  const existing = await findOwnBatch(operatorEmail, id);

  if (existing.status !== "open") {
    throw new HttpError(409, "Only open batches can be edited");
  }

  const sold: number = existing.totalKg - existing.availableKg;
  const newTotal: number = payload.totalKg ?? existing.totalKg;
  const newMin: number = payload.minOrderKg ?? existing.minOrderKg;

  if (newTotal < sold) {
    throw new HttpError(
      400,
      `Total kg cannot be lower than the ${sold} kg already sold`,
    );
  }
  if (newMin > newTotal) {
    throw new HttpError(400, "minOrderKg cannot be greater than totalKg");
  }
  if (
    payload.harvestDate !== undefined &&
    payload.harvestDate.getTime() !== existing.harvestDate.getTime() &&
    payload.harvestDate.getTime() <= Date.now()
  ) {
    throw new HttpError(400, "Harvest date must be a future date");
  }

  // one atomic update: availableKg is recalculated inside MongoDB,
  // so a payment that lands at the same moment can never be lost
  const setStage: PipelineStage.Set["$set"] = {};
  for (const [key, value] of Object.entries(payload)) {
    setStage[key] = { $literal: value };
  }
  if (payload.totalKg !== undefined) {
    setStage.availableKg = {
      $subtract: [
        { $literal: newTotal },
        { $subtract: ["$totalKg", "$availableKg"] },
      ],
    };
  }
  const pipeline: PipelineStage.Set[] = [{ $set: setStage }];

  const updated: IBatch | null = await Batch.findOneAndUpdate(
    {
      _id: existing._id,
      operatorEmail,
      status: "open",
      $expr: { $lte: [{ $subtract: ["$totalKg", "$availableKg"] }, newTotal] },
    },
    pipeline,
    { new: true, updatePipeline: true },
  )
    .lean<IBatch>()
    .exec();

  if (!updated) {
    throw new HttpError(
      409,
      "Batch could not be updated because it changed in the meantime. Please refresh and try again.",
    );
  }
  return updated;
}

export async function deleteBatch(
  operatorEmail: string,
  id: string,
): Promise<void> {
  const batch = await findOwnBatch(operatorEmail, id);

  const paidOrders: number = await Order.countDocuments({
    batchId: batch._id,
    paymentStatus: { $in: ["paid", "refund_pending"] },
  });
  if (paidOrders > 0) {
    throw new HttpError(
      409,
      `This batch has ${paidOrders} paid order(s) and cannot be deleted`,
    );
  }

  await Order.deleteMany({ batchId: batch._id, paymentStatus: "unpaid" });
  await Batch.deleteOne({ _id: batch._id });
}

export async function changeBatchStatus(
  operatorEmail: string,
  id: string,
  next: BatchStatus,
): Promise<IBatch> {
  const batch = await findOwnBatch(operatorEmail, id);

  if (!ALLOWED_TRANSITIONS[batch.status].includes(next)) {
    throw new HttpError(
      409,
      `Cannot change a ${batch.status} batch to ${next}`,
    );
  }

  // conditional update: only succeeds if the status is still what we just read
  const updated: IBatch | null = await Batch.findOneAndUpdate(
    { _id: batch._id, operatorEmail, status: batch.status },
    { $set: { status: next } },
    { new: true },
  )
    .lean<IBatch>()
    .exec();

  if (!updated) {
    throw new HttpError(
      409,
      "Batch status changed in the meantime. Please refresh.",
    );
  }

  // all of its orders follow
  if (next === "dispatched") {
    await Order.updateMany(
      { batchId: batch._id, status: "confirmed" },
      { $set: { status: "dispatched" } },
    );
  } else if (next === "delivered") {
    await Order.updateMany(
      { batchId: batch._id, status: "dispatched" },
      { $set: { status: "delivered" } },
    );
  } else if (next === "cancelled") {
    await Order.updateMany(
      { batchId: batch._id, status: "confirmed" },
      { $set: { status: "cancelled", paymentStatus: "refund_pending" } },
    );
  }

  return updated;
}

export async function getBatchById(id: string): Promise<IBatch> {
  if (!isValidObjectId(id)) {
    throw new HttpError(404, "Batch not found");
  }
  const batch: IBatch | null = await Batch.findById(id).lean<IBatch>().exec();
  if (!batch) {
    throw new HttpError(404, "Batch not found");
  }
  return batch;
}

export function getOperatorBatches(operatorEmail: string): Promise<IBatch[]> {
  return Batch.find({ operatorEmail })
    .sort({ createdAt: -1 })
    .lean<IBatch[]>()
    .exec();
}

export interface BatchOrdersResult {
  batch: IBatch;
  orders: IOrder[];
  summary: {
    totalOrders: number;
    kgSold: number;
    kgLeft: number;
    revenue: number;
  };
}

export async function getBatchOrders(
  operatorEmail: string,
  id: string,
): Promise<BatchOrdersResult> {
  const batch = await findOwnBatch(operatorEmail, id);

  const [orders, revenueRows] = await Promise.all([
    Order.find({
      batchId: batch._id,
      paymentStatus: { $in: ["paid", "refund_pending"] },
    })
      .sort({ createdAt: -1 })
      .lean<IOrder[]>()
      .exec(),
    Payment.aggregate<{ _id: null; total: number }>([
      { $match: { batchId: batch._id, status: "VALID" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
  ]);

  return {
    batch,
    orders,
    summary: {
      totalOrders: orders.length,
      kgSold: batch.totalKg - batch.availableKg,
      kgLeft: batch.availableKg,
      revenue: revenueRows[0]?.total ?? 0,
    },
  };
}

const SORT_MAP: Record<BatchSort, Record<string, 1 | -1>> = {
  latest: { createdAt: -1, _id: -1 },
  "price-asc": { pricePerKg: 1, _id: 1 },
  "price-desc": { pricePerKg: -1, _id: 1 },
  "harvest-asc": { harvestDate: 1, _id: 1 },
};

// the search text is user input, so special regex characters are escaped
function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export type BatchWithRating = IBatch & { farmRating: RatingSummary };

export interface BatchListResult {
  batches: BatchWithRating[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

async function attachFarmRatings(
  batches: IBatch[],
): Promise<BatchWithRating[]> {
  const emails: string[] = [
    ...new Set(batches.map((batch: IBatch): string => batch.operatorEmail)),
  ];
  const ratings = await getFarmRatings(emails);
  return batches.map(
    (batch: IBatch): BatchWithRating => ({
      ...batch,
      farmRating: ratingOrEmpty(ratings, batch.operatorEmail),
    }),
  );
}

export async function getBatchWithRating(id: string): Promise<BatchWithRating> {
  const batch: IBatch = await getBatchById(id);
  const [withRating] = await attachFarmRatings([batch]);
  return withRating;
}

export async function listOpenBatches(
  query: BatchListQuery,
): Promise<BatchListResult> {
  const filter: QueryFilter<IBatch> = { status: "open" };

  if (query.search.length > 0) {
    const pattern = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ title: pattern }, { cropName: pattern }];
  }
  if (query.category !== undefined) {
    filter.category = query.category;
  }
  if (query.district !== undefined) {
    filter.district = query.district;
  }
  if (query.inStock) {
    filter.availableKg = { $gt: 0 };
  }

  const [batches, total] = await Promise.all([
    Batch.find(filter)
      .sort(SORT_MAP[query.sort])
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean<IBatch[]>()
      .exec(),
    Batch.countDocuments(filter),
  ]);

  return {
    batches: await attachFarmRatings(batches),
    total,
    page: query.page,
    limit: query.limit,
    totalPages: Math.ceil(total / query.limit),
  };
}
