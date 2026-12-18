import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { HttpError } from "../../utils/httpError";
import {
  cancelPayment,
  confirmCheckout,
  listMyPayments,
} from "./payment.service";

function requireBuyerEmail(req: Request): string {
  if (!req.dbUser) {
    throw new HttpError(401, "Unauthorized");
  }
  return req.dbUser.email;
}

function readBodyText(body: unknown, key: string): string {
  const value: unknown =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)[key]
      : undefined;
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.length > 200
  ) {
    throw new HttpError(400, `${key} is required`);
  }
  return value.trim();
}

export const getMyPayments = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const payments = await listMyPayments(requireBuyerEmail(req));
    res.send({ success: true, payments });
  },
);

export const postConfirmPayment = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const sessionId: string = readBodyText(req.body, "sessionId");
    if (!sessionId.startsWith("cs_")) {
      throw new HttpError(400, "Invalid sessionId");
    }
    const outcome = await confirmCheckout(requireBuyerEmail(req), sessionId);
    res.send({ success: true, ...outcome });
  },
);

export const postCancelPayment = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const tranId: string = readBodyText(req.body, "tranId");
    const outcome = await cancelPayment(requireBuyerEmail(req), tranId);
    res.send({ success: true, ...outcome });
  },
);
