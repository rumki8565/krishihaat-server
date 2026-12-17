import dotenv from "dotenv";

dotenv.config();

interface Env {
  PORT: number;
  NODE_ENV: string;
  MONGODB_URI: string;
  CLIENT_URLS: string[];
  CLIENT_URL: string;
  SERVER_URL: string;
  JWT_SECRET: string;
  SSLC_STORE_ID: string;
  SSLC_STORE_PASSWORD: string;
  SSLC_IS_LIVE: boolean;
  GEMINI_API_KEY: string;
  GEMINI_MODEL: string;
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

export const env: Env = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: process.env.NODE_ENV || "development",
  MONGODB_URI: requireEnv("MONGODB_URI"),
  CLIENT_URLS: requireEnv("CLIENT_URLS")
    .split(",")
    .map((url: string): string => stripTrailingSlash(url.trim()))
    .filter((url: string): boolean => url.length > 0),
  CLIENT_URL: stripTrailingSlash(requireEnv("CLIENT_URL")),
  SERVER_URL: stripTrailingSlash(requireEnv("SERVER_URL")),
  JWT_SECRET: requireEnv("JWT_SECRET"),
  SSLC_STORE_ID: requireEnv("SSLC_STORE_ID"),
  SSLC_STORE_PASSWORD: requireEnv("SSLC_STORE_PASSWORD"),
  SSLC_IS_LIVE: process.env.SSLC_IS_LIVE === "true",
  GEMINI_API_KEY: requireEnv("GEMINI_API_KEY"),
  GEMINI_MODEL: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
};
