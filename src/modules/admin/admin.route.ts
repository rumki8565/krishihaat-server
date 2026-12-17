import { Router } from "express";
import { verifyAdmin, verifyToken } from "../../middlewares/auth.middleware";
import { adminStats } from "../stats/stats.controller";
import {
  getBatchesForAdmin,
  getPaymentsForAdmin,
  getUsers,
  patchUserVerify,
} from "./admin.controller";

export const adminRouter: Router = Router();

// every admin route needs a valid token AND the admin role
adminRouter.use(verifyToken, verifyAdmin);

adminRouter.get("/users", getUsers);
adminRouter.patch("/users/:id/verify", patchUserVerify);
adminRouter.get("/batches", getBatchesForAdmin);
adminRouter.get("/payments", getPaymentsForAdmin);
adminRouter.get("/stats", adminStats);
