import { Crop, ICrop } from "./crop.model";
import { Batch } from "../batch/batch.model";
import { HttpError } from "../../utils/httpError";
import { CropPayload } from "./crop.validation";

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === 11000
  );
}

export function listCrops(activeOnly: boolean): Promise<ICrop[]> {
  const filter: { isActive?: boolean } = activeOnly ? { isActive: true } : {};
  return Crop.find(filter)
    .sort({ category: 1, name: 1 })
    .lean<ICrop[]>()
    .exec();
}

export async function getCropById(id: string): Promise<ICrop> {
  const crop: ICrop | null = await Crop.findById(id).lean<ICrop>().exec();
  if (!crop) {
    throw new HttpError(404, "Crop not found");
  }
  return crop;
}

export async function createCrop(payload: CropPayload): Promise<ICrop> {
  try {
    const created = await Crop.create(payload);
    return created.toObject();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new HttpError(409, "A crop with this name already exists");
    }
    throw error;
  }
}

export async function updateCrop(
  id: string,
  payload: CropPayload,
): Promise<ICrop> {
  let updated: ICrop | null;
  try {
    updated = await Crop.findByIdAndUpdate(
      id,
      { $set: payload },
      { new: true, runValidators: true },
    )
      .lean<ICrop>()
      .exec();
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new HttpError(409, "A crop with this name already exists");
    }
    throw error;
  }

  if (!updated) {
    throw new HttpError(404, "Crop not found");
  }

  // keep the copied crop name / category inside this crop's batches in sync
  if (payload.name !== undefined || payload.category !== undefined) {
    await Batch.updateMany(
      { cropId: updated._id },
      { $set: { cropName: updated.name, category: updated.category } },
    );
  }

  return updated;
}

export async function deleteCrop(id: string): Promise<void> {
  const crop: ICrop | null = await Crop.findById(id).lean<ICrop>().exec();
  if (!crop) {
    throw new HttpError(404, "Crop not found");
  }

  const batchCount: number = await Batch.countDocuments({ cropId: crop._id });
  if (batchCount > 0) {
    throw new HttpError(
      409,
      `This crop is used by ${batchCount} batch(es) and cannot be deleted. Deactivate it instead.`,
    );
  }

  await Crop.deleteOne({ _id: crop._id });
}
