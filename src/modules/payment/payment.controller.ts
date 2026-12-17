import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { HttpError } from "../../utils/httpError";
import { listMyPayments } from "./payment.service";

export const getMyPayments = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.dbUser) {
      throw new HttpError(401, "Unauthorized");
    }
    const payments = await listMyPayments(req.dbUser.email);
    res.send({ success: true, payments });
  },
);
