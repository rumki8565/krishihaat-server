import { HttpError } from "../../utils/httpError";
import { CROP_CATEGORIES, CropCategory } from "../../utils/constants";

export interface CropPayload {
  name?: string;
  category?: CropCategory;
  image?: string;
  season?: string;
  description?: string;
  isActive?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCropCategory(value: string): value is CropCategory {
  return (CROP_CATEGORIES as readonly string[]).includes(value);
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

// requireAll = true for create, false for update (only sent fields are checked)
export function parseCropPayload(
  body: unknown,
  requireAll: boolean,
): CropPayload {
  if (!isRecord(body)) {
    throw new HttpError(400, "Invalid request body");
  }

  const payload: CropPayload = {};

  const textFields = ["name", "season", "description"] as const;
  for (const key of textFields) {
    const value: unknown = body[key];
    if (value === undefined) {
      if (requireAll) {
        throw new HttpError(400, `${key} is required`);
      }
      continue;
    }
    if (typeof value !== "string" || value.trim().length === 0) {
      throw new HttpError(400, `${key} must be a non-empty text`);
    }
    payload[key] = value.trim();
  }

  const category: unknown = body.category;
  if (category === undefined) {
    if (requireAll) {
      throw new HttpError(400, "category is required");
    }
  } else {
    if (typeof category !== "string" || !isCropCategory(category)) {
      throw new HttpError(
        400,
        `category must be one of: ${CROP_CATEGORIES.join(", ")}`,
      );
    }
    payload.category = category;
  }

  const image: unknown = body.image;
  if (image === undefined) {
    if (requireAll) {
      throw new HttpError(400, "image is required");
    }
  } else {
    if (typeof image !== "string" || !isHttpUrl(image.trim())) {
      throw new HttpError(400, "image must be a valid http/https URL");
    }
    payload.image = image.trim();
  }

  const isActive: unknown = body.isActive;
  if (isActive !== undefined) {
    if (typeof isActive !== "boolean") {
      throw new HttpError(400, "isActive must be true or false");
    }
    payload.isActive = isActive;
  }

  if (!requireAll && Object.keys(payload).length === 0) {
    throw new HttpError(400, "Nothing to update");
  }

  return payload;
}
