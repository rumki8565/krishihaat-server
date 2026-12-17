import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { assertValidId } from "../../utils/validateId";
import { HttpError } from "../../utils/httpError";
import { parseOptionalEnum } from "../../utils/parseEnum";
import {
  BATCH_STATUSES,
  PAYMENT_RECORD_STATUSES,
  USER_ROLES,
} from "../../utils/constants";
import {
  listAllBatches,
  listAllPayments,
  listAllUsers,
  setOperatorVerification,
} from "./admin.service";

export const getUsers = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const role = parseOptionalEnum(req.query.role, USER_ROLES, "role");
    const users = await listAllUsers(role);
    res.send({ success: true, users });
  },
);

export const patchUserVerify = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const body: unknown = req.body;
    const isVerified: unknown =
      typeof body === "object" && body !== null
        ? (body as Record<string, unknown>).isVerified
        : undefined;
    if (typeof isVerified !== "boolean") {
      throw new HttpError(400, "isVerified must be true or false");
    }

    const user = await setOperatorVerification(
      assertValidId(String(req.params.id)),
      isVerified,
    );
    res.send({
      success: true,
      message: isVerified ? "Operator verified" : "Operator unverified",
      user,
    });
  },
);

export const getBatchesForAdmin = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const status = parseOptionalEnum(
      req.query.status,
      BATCH_STATUSES,
      "status",
    );
    const batches = await listAllBatches(status);
    res.send({ success: true, batches });
  },
);

export const getPaymentsForAdmin = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const status = parseOptionalEnum(
      req.query.status,
      PAYMENT_RECORD_STATUSES,
      "status",
    );
    const result = await listAllPayments(status);
    res.send({ success: true, ...result });
  },
);
