import dotenv from "dotenv";

dotenv.config();

interface Env {
  PORT: number;
  NODE_ENV: string;
  MONGODB_URI: string;
  CLIENT_URLS: string[];
  CLIENT_URL: string;
  JWT_SECRET: string;
  STRIPE_SECRET_KEY: string;
  STRIPE_CURRENCY: string;
  STRIPE_BDT_PER_UNIT: number;
  GEMINI_API_KEY: string;
  GEMINI_MODEL: string;
  STRIPE_WEBHOOK_SECRET: string;
}

function requireEnv(name: string): string {
  const value: string | undefined = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

const stripeCurrency: string = (process.env.STRIPE_CURRENCY || "bdt")
  .trim()
  .toLowerCase();
const bdtPerUnit: number = Number(process.env.STRIPE_BDT_PER_UNIT) || 0;

if (stripeCurrency !== "bdt" && bdtPerUnit <= 0) {
  throw new Error(
    "STRIPE_BDT_PER_UNIT is required when STRIPE_CURRENCY is not bdt",
  );
}

export const env: Env = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: process.env.NODE_ENV || "development",
  MONGODB_URI: requireEnv("MONGODB_URI"),
  CLIENT_URLS: requireEnv("CLIENT_URLS")
    .split(",")
    .map((url: string): string => stripTrailingSlash(url.trim()))
    .filter((url: string): boolean => url.length > 0),
  CLIENT_URL: stripTrailingSlash(requireEnv("CLIENT_URL")),
  JWT_SECRET: requireEnv("JWT_SECRET"),
  STRIPE_SECRET_KEY: requireEnv("STRIPE_SECRET_KEY"),
  STRIPE_CURRENCY: stripeCurrency,
  STRIPE_BDT_PER_UNIT: bdtPerUnit,
  GEMINI_API_KEY: requireEnv("GEMINI_API_KEY"),
  GEMINI_MODEL: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET ?? "",
};
