import { Router } from "express";
import { verifyToken, verifyUser } from "../../middlewares/auth.middleware";
import {
  getMyPayments,
  postCancelPayment,
  postConfirmPayment,
} from "./payment.controller";

export const paymentRouter: Router = Router();

// buyer only (token required)
paymentRouter.get("/my", verifyToken, verifyUser, getMyPayments);
paymentRouter.post("/confirm", verifyToken, verifyUser, postConfirmPayment);
paymentRouter.post("/cancel", verifyToken, verifyUser, postCancelPayment);
