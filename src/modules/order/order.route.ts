import { Router } from "express";
import { verifyToken, verifyUser } from "../../middlewares/auth.middleware";
import { getMyOrders, getOrderByTranId, postOrder } from "./order.controller";

export const orderRouter: Router = Router();

orderRouter.post("/", verifyToken, verifyUser, postOrder);
orderRouter.get("/my", verifyToken, verifyUser, getMyOrders);
orderRouter.get("/tran/:tranId", verifyToken, verifyUser, getOrderByTranId);
