import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { HttpError } from "../../utils/httpError";
import { env } from "../../config/env";
import {
  PaymentOutcome,
  handleCancel,
  handleFail,
  handleSuccess,
  listMyPayments,
} from "./payment.service";

export const getMyPayments = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.dbUser) {
      throw new HttpError(401, "Unauthorized");
    }
    const payments = await listMyPayments(req.dbUser.email);
    res.send({ success: true, payments });
  },
);

function buildRedirectUrl(outcome: PaymentOutcome): string {
  const params = new URLSearchParams({ tranId: outcome.tranId });
  if (outcome.batchId) {
    params.set("batchId", outcome.batchId);
  }

  switch (outcome.kind) {
    case "confirmed":
      params.set("result", "confirmed");
      return `${env.CLIENT_URL}/payment/success?${params.toString()}`;
    case "sold_out":
      params.set("result", "sold_out");
      return `${env.CLIENT_URL}/payment/success?${params.toString()}`;
    case "cancelled":
      return `${env.CLIENT_URL}/payment/cancel?${params.toString()}`;
    default:
      return `${env.CLIENT_URL}/payment/fail?${params.toString()}`;
  }
}

// SSLCommerz posts here (no token); the browser is then redirected to the client
export const paymentSuccess = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const outcome = await handleSuccess(req.body);
    res.redirect(303, buildRedirectUrl(outcome));
  },
);

export const paymentFail = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const outcome = await handleFail(req.body);
    res.redirect(303, buildRedirectUrl(outcome));
  },
);

export const paymentCancel = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const outcome = await handleCancel(req.body);
    res.redirect(303, buildRedirectUrl(outcome));
  },
);
