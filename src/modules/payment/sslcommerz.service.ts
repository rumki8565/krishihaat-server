import { env } from "../../config/env";
import { HttpError } from "../../utils/httpError";

const BASE_URL: string = env.SSLC_IS_LIVE
  ? "https://securepay.sslcommerz.com"
  : "https://sandbox.sslcommerz.com";

export interface InitPaymentInput {
  tranId: string;
  amount: number;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  address: string;
  district: string;
  productName: string;
  productCategory: string;
}

interface SslInitResponse {
  status?: string;
  failedreason?: string;
  GatewayPageURL?: string;
}

export interface SslValidationResponse {
  status?: string; // VALID | VALIDATED | INVALID_TRANSACTION
  tran_id?: string;
  val_id?: string;
  amount?: string;
  currency?: string;
  card_type?: string;
}

export async function initSslPayment(input: InitPaymentInput): Promise<string> {
  const body = new URLSearchParams({
    store_id: env.SSLC_STORE_ID,
    store_passwd: env.SSLC_STORE_PASSWORD,
    total_amount: input.amount.toFixed(2),
    currency: "BDT",
    tran_id: input.tranId,
    success_url: `${env.SERVER_URL}/api/payments/success`,
    fail_url: `${env.SERVER_URL}/api/payments/fail`,
    cancel_url: `${env.SERVER_URL}/api/payments/cancel`,
    cus_name: input.buyerName,
    cus_email: input.buyerEmail,
    cus_phone: input.buyerPhone,
    cus_add1: input.address,
    cus_city: input.district,
    cus_country: "Bangladesh",
    shipping_method: "NO",
    product_name: input.productName,
    product_category: input.productCategory,
    product_profile: "general",
  });

  let data: SslInitResponse;
  try {
    const response = await fetch(`${BASE_URL}/gwprocess/v4/api.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    data = (await response.json()) as SslInitResponse;
  } catch {
    throw new HttpError(
      502,
      "Could not reach the payment gateway. Please try again.",
    );
  }

  if (data.status !== "SUCCESS" || !data.GatewayPageURL) {
    throw new HttpError(
      502,
      `Payment gateway rejected the request${data.failedreason ? `: ${data.failedreason}` : ""}`,
    );
  }
  return data.GatewayPageURL;
}

// used in Part 2 (success route)
export async function validateSslPayment(
  valId: string,
): Promise<SslValidationResponse> {
  const url = new URL(`${BASE_URL}/validator/api/validationserverAPI.php`);
  url.searchParams.set("val_id", valId);
  url.searchParams.set("store_id", env.SSLC_STORE_ID);
  url.searchParams.set("store_passwd", env.SSLC_STORE_PASSWORD);
  url.searchParams.set("format", "json");

  try {
    const response = await fetch(url);
    return (await response.json()) as SslValidationResponse;
  } catch {
    throw new HttpError(502, "Could not validate the payment with the gateway");
  }
}
