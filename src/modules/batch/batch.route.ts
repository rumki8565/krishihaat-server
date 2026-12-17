import { Router } from "express";
import {
  verifyOperator,
  verifyToken,
  verifyVerifiedOperator,
} from "../../middlewares/auth.middleware";
import {
  getBatch,
  getBatches,
  getMyBatches,
  getOrdersOfBatch,
  patchBatch,
  patchBatchStatus,
  postBatch,
  removeBatch,
} from "./batch.controller";

export const batchRouter: Router = Router();

// public list: search, filter, sort, pagination
batchRouter.get("/", getBatches);

// operator: own batches (must stay above "/:id")
batchRouter.get("/my", verifyToken, verifyOperator, getMyBatches);

// public
batchRouter.get("/:id", getBatch);

// operator
batchRouter.get("/:id/orders", verifyToken, verifyOperator, getOrdersOfBatch);

// verified operator only (create / change)
batchRouter.post(
  "/",
  verifyToken,
  verifyOperator,
  verifyVerifiedOperator,
  postBatch,
);
batchRouter.patch(
  "/:id",
  verifyToken,
  verifyOperator,
  verifyVerifiedOperator,
  patchBatch,
);
batchRouter.delete(
  "/:id",
  verifyToken,
  verifyOperator,
  verifyVerifiedOperator,
  removeBatch,
);
batchRouter.patch(
  "/:id/status",
  verifyToken,
  verifyOperator,
  verifyVerifiedOperator,
  patchBatchStatus,
);
