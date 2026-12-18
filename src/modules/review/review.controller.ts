import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { assertValidId } from "../../utils/validateId";
import { HttpError } from "../../utils/httpError";
import { parseCreateReview } from "./review.validation";
import {
  createReview,
  listBatchReviews,
  listMyReviews,
} from "./review.service";

export const postReview = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.dbUser) {
      throw new HttpError(401, "Unauthorized");
    }
    const payload = parseCreateReview(req.body);
    const review = await createReview(req.dbUser, payload);
    res
      .status(201)
      .send({ success: true, message: "Thank you for your review", review });
  },
);

export const getMyReviews = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.dbUser) {
      throw new HttpError(401, "Unauthorized");
    }
    const reviews = await listMyReviews(req.dbUser.email);
    res.send({ success: true, reviews });
  },
);

export const getReviewsOfBatch = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const result = await listBatchReviews(
      assertValidId(String(req.params.batchId)),
    );
    res.send({ success: true, ...result });
  },
);
