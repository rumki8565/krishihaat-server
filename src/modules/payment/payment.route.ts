import { Router } from "express";
import { verifyToken, verifyUser } from "../../middlewares/auth.middleware";
import {
  getMyPayments,
  paymentCancel,
  paymentFail,
  paymentSuccess,
} from "./payment.controller";

export const paymentRouter: Router = Router();

// buyer
paymentRouter.get("/my", verifyToken, verifyUser, getMyPayments);

// called by SSLCommerz (no token): they validate with the gateway themselves
paymentRouter.post("/success", paymentSuccess);
paymentRouter.post("/fail", paymentFail);
paymentRouter.post("/cancel", paymentCancel);
