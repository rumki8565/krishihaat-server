import { Router } from "express";
import {
  verifyOperator,
  verifyToken,
  verifyUser,
} from "../../middlewares/auth.middleware";
import { postBatchDescription, postChat } from "./ai.controller";

export const aiRouter: Router = Router();

// buyer feature
aiRouter.post("/chat", verifyToken, verifyUser, postChat);

// operator feature
aiRouter.post(
  "/batch-description",
  verifyToken,
  verifyOperator,
  postBatchDescription,
);
