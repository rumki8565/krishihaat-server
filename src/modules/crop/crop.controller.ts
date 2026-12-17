import { Request, Response } from "express";
import { assertValidId } from "../../utils/validateId";
import { asyncHandler } from "../../utils/asyncHandler";
import { parseCropPayload } from "./crop.validation";
import {
  createCrop,
  deleteCrop,
  getCropById,
  listCrops,
  updateCrop,
} from "./crop.service";

// GET /api/crops           -> all crops (admin table)
// GET /api/crops?active=true -> only active crops (Add Batch dropdown, home page)
export const getCrops = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const activeOnly: boolean = req.query.active === "true";
    const crops = await listCrops(activeOnly);
    res.send({ success: true, crops });
  },
);

export const getCrop = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const crop = await getCropById(assertValidId(String(req.params.id)));
    res.send({ success: true, crop });
  },
);

export const postCrop = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const payload = parseCropPayload(req.body, true);
    const crop = await createCrop(payload);
    res.status(201).send({ success: true, message: "Crop created", crop });
  },
);

export const patchCrop = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const payload = parseCropPayload(req.body, false);
    const crop = await updateCrop(
      assertValidId(String(req.params.id)),
      payload,
    );
    res.send({ success: true, message: "Crop updated", crop });
  },
);

export const removeCrop = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    await deleteCrop(assertValidId(String(req.params.id)));
    res.send({ success: true, message: "Crop deleted" });
  },
);
