import { HttpError } from "../../utils/httpError";
import {
  BATCH_STATUSES,
  BatchStatus,
  CROP_CATEGORIES,
  CropCategory,
  DISTRICTS,
} from "../../utils/constants";

export interface BatchFields {
  title: string;
  description: string;
  image: string;
  district: string;
  harvestDate: Date;
  totalKg: number;
  pricePerKg: number;
  minOrderKg: number;
  deliveryCharge: number;
}

export interface CreateBatchPayload extends BatchFields {
  cropId: string;
}

export type UpdateBatchPayload = Partial<BatchFields>;

const REQUIRED_KEYS: readonly (keyof BatchFields)[] = [
  "title",
  "description",
  "image",
  "district",
  "harvestDate",
  "totalKg",
  "pricePerKg",
  "minOrderKg",
  "deliveryCharge",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDistrict(value: string): boolean {
  return (DISTRICTS as readonly string[]).includes(value);
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function readText(
  body: Record<string, unknown>,
  key: string,
): string | undefined {
  const value: unknown = body[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new HttpError(400, `${key} must be a non-empty text`);
  }
  return value.trim();
}

function readNumber(
  body: Record<string, unknown>,
  key: string,
  whole: boolean,
): number | undefined {
  const value: unknown = body[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new HttpError(400, `${key} must be a positive number`);
  }
  if (whole && !Number.isInteger(value)) {
    throw new HttpError(400, `${key} must be a whole number`);
  }
  return value;
}

function readDate(
  body: Record<string, unknown>,
  key: string,
): Date | undefined {
  const value: unknown = body[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string" && typeof value !== "number") {
    throw new HttpError(400, `${key} must be a valid date`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, `${key} must be a valid date`);
  }
  return date;
}

function parseFields(body: Record<string, unknown>): Partial<BatchFields> {
  const fields: Partial<BatchFields> = {};

  const title = readText(body, "title");
  if (title !== undefined) fields.title = title;

  const description = readText(body, "description");
  if (description !== undefined) fields.description = description;

  const image = readText(body, "image");
  if (image !== undefined) {
    if (!isHttpUrl(image)) {
      throw new HttpError(400, "image must be a valid http/https URL");
    }
    fields.image = image;
  }

  const district = readText(body, "district");
  if (district !== undefined) {
    if (!isDistrict(district)) {
      throw new HttpError(
        400,
        "district must be one of the 64 districts of Bangladesh",
      );
    }
    fields.district = district;
  }

  const harvestDate = readDate(body, "harvestDate");
  if (harvestDate !== undefined) fields.harvestDate = harvestDate;

  const totalKg = readNumber(body, "totalKg", true);
  if (totalKg !== undefined) fields.totalKg = totalKg;

  const pricePerKg = readNumber(body, "pricePerKg", false);
  if (pricePerKg !== undefined) fields.pricePerKg = pricePerKg;

  const minOrderKg = readNumber(body, "minOrderKg", true);
  if (minOrderKg !== undefined) fields.minOrderKg = minOrderKg;

  const deliveryCharge = readNumber(body, "deliveryCharge", false);
  if (deliveryCharge !== undefined) fields.deliveryCharge = deliveryCharge;

  return fields;
}

export function parseCreateBatch(body: unknown): CreateBatchPayload {
  if (!isRecord(body)) {
    throw new HttpError(400, "Invalid request body");
  }

  const cropId = readText(body, "cropId");
  if (cropId === undefined) {
    throw new HttpError(400, "cropId is required");
  }

  const fields = parseFields(body);
  for (const key of REQUIRED_KEYS) {
    if (fields[key] === undefined) {
      throw new HttpError(400, `${key} is required`);
    }
  }

  const complete = fields as BatchFields;
  if (complete.minOrderKg > complete.totalKg) {
    throw new HttpError(400, "minOrderKg cannot be greater than totalKg");
  }

  return { cropId, ...complete };
}

export function parseUpdateBatch(body: unknown): UpdateBatchPayload {
  if (!isRecord(body)) {
    throw new HttpError(400, "Invalid request body");
  }
  const fields = parseFields(body);
  if (Object.keys(fields).length === 0) {
    throw new HttpError(400, "Nothing to update");
  }
  return fields;
}

export function parseStatusBody(body: unknown): BatchStatus {
  if (!isRecord(body) || typeof body.status !== "string") {
    throw new HttpError(400, "status is required");
  }
  const status = body.status;
  const known = (BATCH_STATUSES as readonly string[]).includes(status);
  if (!known || status === "open") {
    throw new HttpError(
      400,
      "status must be one of: dispatched, delivered, cancelled",
    );
  }
  return status as BatchStatus;
}

export const BATCH_SORTS = [
  "latest",
  "price-asc",
  "price-desc",
  "harvest-asc",
] as const;
export type BatchSort = (typeof BATCH_SORTS)[number];

export interface BatchListQuery {
  search: string;
  category?: CropCategory;
  district?: string;
  sort: BatchSort;
  page: number;
  limit: number;
  inStock: boolean;
}

const DEFAULT_LIMIT = 9;
const MAX_LIMIT = 50;
const MAX_SEARCH_LENGTH = 100;

function readQueryString(
  query: Record<string, unknown>,
  key: string,
): string | undefined {
  const value: unknown = query[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new HttpError(400, `${key} must be a single text value`);
  }
  const trimmed: string = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function parseBatchListQuery(
  query: Record<string, unknown>,
): BatchListQuery {
  const search: string = readQueryString(query, "search") ?? "";
  if (search.length > MAX_SEARCH_LENGTH) {
    throw new HttpError(
      400,
      `search must be at most ${MAX_SEARCH_LENGTH} characters`,
    );
  }

  const categoryRaw: string | undefined = readQueryString(query, "category");
  let category: CropCategory | undefined;
  if (categoryRaw !== undefined) {
    if (!(CROP_CATEGORIES as readonly string[]).includes(categoryRaw)) {
      throw new HttpError(
        400,
        `category must be one of: ${CROP_CATEGORIES.join(", ")}`,
      );
    }
    category = categoryRaw as CropCategory;
  }

  const district: string | undefined = readQueryString(query, "district");
  if (district !== undefined && !isDistrict(district)) {
    throw new HttpError(
      400,
      "district must be one of the 64 districts of Bangladesh",
    );
  }

  const sortRaw: string = readQueryString(query, "sort") ?? "latest";
  if (!(BATCH_SORTS as readonly string[]).includes(sortRaw)) {
    throw new HttpError(400, `sort must be one of: ${BATCH_SORTS.join(", ")}`);
  }

  const page: number = Math.max(
    1,
    Math.floor(Number(readQueryString(query, "page"))) || 1,
  );
  const limit: number = Math.min(
    MAX_LIMIT,
    Math.max(
      1,
      Math.floor(Number(readQueryString(query, "limit"))) || DEFAULT_LIMIT,
    ),
  );

  return {
    search,
    category,
    district,
    sort: sortRaw as BatchSort,
    page,
    limit,
    inStock: readQueryString(query, "inStock") === "true",
  };
}
