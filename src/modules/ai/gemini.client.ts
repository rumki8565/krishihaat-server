import { GoogleGenAI, Type } from "@google/genai";
import { env } from "../../config/env";
import { HttpError } from "../../utils/httpError";

const client: GoogleGenAI = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

export interface GeminiMessage {
  role: "user" | "model";
  text: string;
}

function toContents(
  messages: GeminiMessage[],
): { role: string; parts: { text: string }[] }[] {
  return messages.map((message: GeminiMessage) => ({
    role: message.role,
    parts: [{ text: message.text }],
  }));
}

function readStatus(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status: unknown = (error as { status: unknown }).status;
    return typeof status === "number" ? status : undefined;
  }
  return undefined;
}

// friendly messages for the client (limit reached, model busy, ...)
function toHttpError(error: unknown): HttpError {
  console.error(
    "Gemini error:",
    error instanceof Error ? error.message : error,
  );
  const status: number | undefined = readStatus(error);
  if (status === 429) {
    return new HttpError(
      429,
      "The AI is busy right now (free limit reached). Please try again in a minute.",
    );
  }
  if (status === 503) {
    return new HttpError(
      503,
      "The AI is overloaded at the moment. Please try again shortly.",
    );
  }
  return new HttpError(
    502,
    "The AI could not answer right now. Please try again.",
  );
}

export async function generateText(
  systemInstruction: string,
  messages: GeminiMessage[],
): Promise<string> {
  try {
    const response = await client.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: toContents(messages),
      config: { systemInstruction, temperature: 0.7 },
    });
    return (response.text ?? "").trim();
  } catch (error) {
    throw toHttpError(error);
  }
}

export interface ChatJson {
  reply: string;
  batchIds: string[];
}

// asks Gemini for {"reply": "...", "batchIds": ["..."]}
export async function generateChatJson(
  systemInstruction: string,
  messages: GeminiMessage[],
): Promise<ChatJson> {
  let raw: string;
  try {
    const response = await client.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: toContents(messages),
      config: {
        systemInstruction,
        temperature: 0.5,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            batchIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ["reply", "batchIds"],
        },
      },
    });
    raw = (response.text ?? "").trim();
  } catch (error) {
    throw toHttpError(error);
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null) {
      const record = parsed as Record<string, unknown>;
      const reply: unknown = record.reply;
      const ids: unknown = record.batchIds;
      if (typeof reply === "string" && reply.trim().length > 0) {
        return {
          reply: reply.trim(),
          batchIds: Array.isArray(ids)
            ? ids.filter((id: unknown): id is string => typeof id === "string")
            : [],
        };
      }
    }
  } catch {
    // not JSON: fall through and use the text as the reply
  }
  if (raw.length > 0) {
    return { reply: raw, batchIds: [] };
  }
  throw new HttpError(
    502,
    "The AI could not answer right now. Please try again.",
  );
}
