import { Router } from "express";
import { verifyToken, verifyUser } from "../../middlewares/auth.middleware";
import { getMyPayments } from "./payment.controller";

export const paymentRouter: Router = Router();

paymentRouter.get("/my", verifyToken, verifyUser, getMyPayments);

// Part 2 adds: POST /success, /fail, /cancel (called by SSLCommerz, no token)
