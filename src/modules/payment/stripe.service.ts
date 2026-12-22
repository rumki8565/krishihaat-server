import Stripe from "stripe";
import { env } from "../../config/env";
import { HttpError } from "../../utils/httpError";

const stripe: Stripe = new Stripe(env.STRIPE_SECRET_KEY);

// BDT and USD are both two-decimal currencies, so the amount is sent in "paisa" / cents
export function toMinorUnits(amountBdt: number): number {
  const inCurrency: number =
    env.STRIPE_CURRENCY === "bdt"
      ? amountBdt
      : amountBdt / env.STRIPE_BDT_PER_UNIT;
  return Math.round(inCurrency * 100);
}

export interface CheckoutInput {
  tranId: string;
  orderId: string;
  batchId: string;
  amountBdt: number;
  buyerEmail: string;
  productName: string;
  description: string;
}

export async function createCheckoutSession(
  input: CheckoutInput,
): Promise<string> {
  const tranId: string = encodeURIComponent(input.tranId);

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      client_reference_id: input.tranId,
      customer_email: input.buyerEmail,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: env.STRIPE_CURRENCY,
            unit_amount: toMinorUnits(input.amountBdt),
            product_data: {
              name: input.productName.slice(0, 200),
              description: input.description.slice(0, 500),
            },
          },
        },
      ],
      metadata: { tranId: input.tranId, orderId: input.orderId },
      success_url: `${env.CLIENT_URL}/payment/success?tranId=${tranId}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.CLIENT_URL}/payment/cancel?tranId=${tranId}&batchId=${encodeURIComponent(input.batchId)}`,
    });

    if (!session.url) {
      throw new HttpError(
        502,
        "Could not start the payment. Please try again.",
      );
    }
    return session.url;
  } catch (error) {
    if (error instanceof HttpError) {
      throw error;
    }
    const detail: string =
      error instanceof Error ? error.message : "unknown error";
    console.error("Stripe checkout error:", detail);
    throw new HttpError(502, "Could not start the payment. Please try again.");
  }
}

export async function retrieveCheckoutSession(
  sessionId: string,
): Promise<Stripe.Checkout.Session> {
  try {
    return await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["payment_intent.payment_method"],
    });
  } catch {
    throw new HttpError(404, "Payment session not found");
  }
}

export interface PaymentIntentInfo {
  id?: string;
  cardType?: string;
}

// the payment intent id is stored as valId, the card brand as cardType
export function readPaymentIntent(
  session: Stripe.Checkout.Session,
): PaymentIntentInfo {
  const intent = session.payment_intent;
  if (intent === null) {
    return {};
  }
  if (typeof intent === "string") {
    return { id: intent };
  }
  const method = intent.payment_method;
  if (method !== null && typeof method !== "string") {
    return {
      id: intent.id,
      cardType: (method.card?.brand ?? method.type).toUpperCase(),
    };
  }
  return { id: intent.id };
}

export function constructWebhookEvent(
  rawBody: Buffer,
  signature: string,
): Stripe.Event {
  return stripe.webhooks.constructEvent(
    rawBody,
    signature,
    env.STRIPE_WEBHOOK_SECRET,
  );
}
