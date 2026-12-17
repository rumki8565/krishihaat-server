import dotenv from "dotenv";

dotenv.config();

interface Env {
  PORT: number;
  NODE_ENV: string;
  MONGODB_URI: string;
  CLIENT_URLS: string[];
  JWT_SECRET: string;
}

function requireEnv(name: string): string {
  const value: string | undefined = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

export const env: Env = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: process.env.NODE_ENV || "development",
  MONGODB_URI: requireEnv("MONGODB_URI"),
  CLIENT_URLS: requireEnv("CLIENT_URLS")
    .split(",")
    .map((url: string): string => url.trim())
    .filter((url: string): boolean => url.length > 0),
  JWT_SECRET: requireEnv("JWT_SECRET"),
};
