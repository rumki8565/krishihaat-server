import { Router } from "express";
import { verifyToken, verifyUser } from "../../middlewares/auth.middleware";
import { getMyOrders, getOrderByTranId, postOrder } from "./order.controller";
import { userStats } from "../stats/stats.controller";

export const orderRouter: Router = Router();

orderRouter.post("/", verifyToken, verifyUser, postOrder);
orderRouter.get("/my", verifyToken, verifyUser, getMyOrders);
orderRouter.get("/my/stats", verifyToken, verifyUser, userStats);
orderRouter.get("/tran/:tranId", verifyToken, verifyUser, getOrderByTranId);
