import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { HttpError } from "../../utils/httpError";
import { parseChatBody, parseDescriptionBody } from "./ai.validation";
import { chatWithAssistant, writeBatchDescription } from "./ai.service";

export const postChat = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const messages = parseChatBody(req.body);
    const result = await chatWithAssistant(messages);
    res.send({ success: true, ...result });
  },
);

export const postBatchDescription = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.dbUser) {
      throw new HttpError(401, "Unauthorized");
    }
    const input = parseDescriptionBody(req.body);
    const description = await writeBatchDescription(req.dbUser, input);
    if (description.length === 0) {
      throw new HttpError(
        502,
        "The AI could not write a description. Please try again.",
      );
    }
    res.send({ success: true, description });
  },
);
