import { Router } from "express";
import { verifyToken, verifyUser } from "../../middlewares/auth.middleware";
import {
  getMyReviews,
  getReviewsOfBatch,
  postReview,
} from "./review.controller";

export const reviewRouter: Router = Router();

// public
reviewRouter.get("/batch/:batchId", getReviewsOfBatch);

// buyer
reviewRouter.get("/my", verifyToken, verifyUser, getMyReviews);
reviewRouter.post("/", verifyToken, verifyUser, postReview);
