import { Request, Response } from "express";
import Stripe from "stripe";
import { env } from "../../config/env";
import { asyncHandler } from "../../utils/asyncHandler";
import { confirmFromWebhook } from "./payment.service";
import { constructWebhookEvent } from "./stripe.service";

const HANDLED_EVENTS: readonly string[] = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.expired",
];

export const stripeWebhook = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (env.STRIPE_WEBHOOK_SECRET === "") {
      res
        .status(503)
        .send({ success: false, message: "Webhook is not configured" });
      return;
    }

    const signature: string | string[] | undefined =
      req.headers["stripe-signature"];
    if (typeof signature !== "string" || !Buffer.isBuffer(req.body)) {
      res
        .status(400)
        .send({ success: false, message: "Invalid webhook request" });
      return;
    }

    let event: Stripe.Event;
    try {
      event = constructWebhookEvent(req.body, signature);
    } catch {
      res.status(400).send({ success: false, message: "Invalid signature" });
      return;
    }

    if (HANDLED_EVENTS.includes(event.type)) {
      const session = event.data.object as Stripe.Checkout.Session;
      // a failure here returns 500, so Stripe tries again later
      await confirmFromWebhook(session.id);
    }

    res.send({ received: true });
  },
);
