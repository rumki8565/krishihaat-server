import { HttpError } from "../../utils/httpError";
import { DISTRICTS } from "../../utils/constants";
import { GeminiMessage } from "./gemini.client";

const MAX_MESSAGES = 10;
const MAX_MESSAGE_LENGTH = 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseChatBody(body: unknown): GeminiMessage[] {
  if (
    !isRecord(body) ||
    !Array.isArray(body.messages) ||
    body.messages.length === 0
  ) {
    throw new HttpError(400, "messages is required");
  }

  const messages: GeminiMessage[] = body.messages.map(
    (item: unknown): GeminiMessage => {
      if (!isRecord(item)) {
        throw new HttpError(400, "Invalid message");
      }
      const role: unknown = item.role;
      const text: unknown = item.text;
      if (role !== "user" && role !== "model") {
        throw new HttpError(400, "message role must be user or model");
      }
      if (typeof text !== "string" || text.trim().length === 0) {
        throw new HttpError(400, "message text is required");
      }
      if (text.length > MAX_MESSAGE_LENGTH) {
        throw new HttpError(
          400,
          `A message can be at most ${MAX_MESSAGE_LENGTH} characters`,
        );
      }
      return { role, text: text.trim() };
    },
  );

  // keep only the latest messages, and the conversation must start and end with the user
  let recent: GeminiMessage[] = messages.slice(-MAX_MESSAGES);
  while (recent.length > 0 && recent[0].role !== "user") {
    recent = recent.slice(1);
  }
  if (recent.length === 0 || recent[recent.length - 1].role !== "user") {
    throw new HttpError(400, "The last message must be from the user");
  }
  return recent;
}

export interface DescriptionInput {
  cropName: string;
  district?: string;
  keywords: string;
  language: "en" | "bn";
}

export function parseDescriptionBody(body: unknown): DescriptionInput {
  if (!isRecord(body)) {
    throw new HttpError(400, "Invalid request body");
  }

  const cropName: unknown = body.cropName;
  if (
    typeof cropName !== "string" ||
    cropName.trim().length === 0 ||
    cropName.length > 100
  ) {
    throw new HttpError(400, "cropName is required (max 100 characters)");
  }

  const keywords: unknown = body.keywords;
  if (
    typeof keywords !== "string" ||
    keywords.trim().length === 0 ||
    keywords.length > 300
  ) {
    throw new HttpError(400, "keywords are required (max 300 characters)");
  }

  let district: string | undefined;
  if (body.district !== undefined && body.district !== "") {
    if (
      typeof body.district !== "string" ||
      !(DISTRICTS as readonly string[]).includes(body.district)
    ) {
      throw new HttpError(
        400,
        "district must be one of the 64 districts of Bangladesh",
      );
    }
    district = body.district;
  }

  const language: unknown = body.language ?? "en";
  if (language !== "en" && language !== "bn") {
    throw new HttpError(400, "language must be en or bn");
  }

  return {
    cropName: cropName.trim(),
    district,
    keywords: keywords.trim(),
    language,
  };
}
