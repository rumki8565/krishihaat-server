import { Router } from "express";
import { verifyOperator, verifyToken } from "../../middlewares/auth.middleware";
import { operatorStats } from "./stats.controller";

// mounted at /api/operator
export const operatorRouter: Router = Router();

operatorRouter.get("/stats", verifyToken, verifyOperator, operatorStats);
