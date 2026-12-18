import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { assertValidId } from "../../utils/validateId";
import { HttpError } from "../../utils/httpError";
import { IUser } from "../user/user.model";
import {
  parseBatchListQuery,
  parseCreateBatch,
  parseStatusBody,
  parseUpdateBatch,
} from "./batch.validation";
import {
  changeBatchStatus,
  createBatch,
  deleteBatch,
  getBatchWithRating,
  getBatchOrders,
  getOperatorBatches,
  listOpenBatches,
  updateBatch,
} from "./batch.service";

// set by verifyOperator; the email always comes from the token, never from the request
function requireOperator(req: Request): IUser {
  if (!req.dbUser) {
    throw new HttpError(401, "Unauthorized");
  }
  return req.dbUser;
}

export const getBatches = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const query = parseBatchListQuery(req.query);
    const result = await listOpenBatches(query);
    res.send({ success: true, ...result });
  },
);

export const getBatch = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const batch = await getBatchWithRating(String(req.params.id));
    res.send({ success: true, batch });
  },
);

export const getMyBatches = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const operator = requireOperator(req);
    const batches = await getOperatorBatches(operator.email);
    res.send({ success: true, batches });
  },
);

export const getOrdersOfBatch = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const operator = requireOperator(req);
    const result = await getBatchOrders(
      operator.email,
      assertValidId(String(req.params.id)),
    );
    res.send({ success: true, ...result });
  },
);

export const postBatch = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const operator = requireOperator(req);
    const payload = parseCreateBatch(req.body);
    const batch = await createBatch(operator, payload);
    res.status(201).send({ success: true, message: "Batch created", batch });
  },
);

export const patchBatch = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const operator = requireOperator(req);
    const payload = parseUpdateBatch(req.body);
    const batch = await updateBatch(
      operator.email,
      assertValidId(String(req.params.id)),
      payload,
    );
    res.send({ success: true, message: "Batch updated", batch });
  },
);

export const removeBatch = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const operator = requireOperator(req);
    await deleteBatch(operator.email, assertValidId(String(req.params.id)));
    res.send({ success: true, message: "Batch deleted" });
  },
);

export const patchBatchStatus = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const operator = requireOperator(req);
    const next = parseStatusBody(req.body);
    const batch = await changeBatchStatus(
      operator.email,
      assertValidId(String(req.params.id)),
      next,
    );
    res.send({ success: true, message: `Batch marked as ${next}`, batch });
  },
);
