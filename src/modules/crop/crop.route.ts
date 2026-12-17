import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middlewares/auth.middleware";
import {
  getCrop,
  getCrops,
  patchCrop,
  postCrop,
  removeCrop,
} from "./crop.controller";

export const cropRouter: Router = Router();

// public
cropRouter.get("/", getCrops);
cropRouter.get("/:id", getCrop);

// admin only
cropRouter.post("/", verifyToken, verifyAdmin, postCrop);
cropRouter.patch("/:id", verifyToken, verifyAdmin, patchCrop);
cropRouter.delete("/:id", verifyToken, verifyAdmin, removeCrop);
