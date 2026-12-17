import { HttpError } from "../../utils/httpError";
import { DISTRICTS, ORDER_STATUSES, OrderStatus } from "../../utils/constants";

export interface CreateOrderPayload {
  batchId: string;
  buyerPhone: string;
  deliveryAddress: string;
  deliveryDistrict: string;
  quantityKg: number;
}

const BD_PHONE = /^(?:\+?88)?01[3-9]\d{8}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readRequiredText(body: Record<string, unknown>, key: string): string {
  const value: unknown = body[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new HttpError(400, `${key} is required`);
  }
  return value.trim();
}

export function parseCreateOrder(body: unknown): CreateOrderPayload {
  if (!isRecord(body)) {
    throw new HttpError(400, "Invalid request body");
  }

  const batchId: string = readRequiredText(body, "batchId");
  const buyerPhone: string = readRequiredText(body, "buyerPhone");
  const deliveryAddress: string = readRequiredText(body, "deliveryAddress");
  const deliveryDistrict: string = readRequiredText(body, "deliveryDistrict");

  if (!BD_PHONE.test(buyerPhone)) {
    throw new HttpError(
      400,
      "Enter a valid Bangladeshi phone number (e.g. 01712345678)",
    );
  }
  if (!(DISTRICTS as readonly string[]).includes(deliveryDistrict)) {
    throw new HttpError(
      400,
      "deliveryDistrict must be one of the 64 districts of Bangladesh",
    );
  }

  const quantityKg: unknown = body.quantityKg;
  if (
    typeof quantityKg !== "number" ||
    !Number.isInteger(quantityKg) ||
    quantityKg < 1
  ) {
    throw new HttpError(400, "quantityKg must be a whole number");
  }

  return { batchId, buyerPhone, deliveryAddress, deliveryDistrict, quantityKg };
}

export function parseOrderStatusFilter(
  value: unknown,
): OrderStatus | undefined {
  if (value === undefined || value === "" || value === "all") {
    return undefined;
  }
  if (
    typeof value !== "string" ||
    !(ORDER_STATUSES as readonly string[]).includes(value)
  ) {
    throw new HttpError(
      400,
      `status must be one of: ${ORDER_STATUSES.join(", ")}`,
    );
  }
  return value as OrderStatus;
}
