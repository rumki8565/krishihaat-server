import { Router } from "express";
import { userRouter } from "../modules/user/user.route";
import { cropRouter } from "../modules/crop/crop.route";
import { batchRouter } from "../modules/batch/batch.route";
import { orderRouter } from "../modules/order/order.route";
import { paymentRouter } from "../modules/payment/payment.route";
import { operatorRouter } from "../modules/stats/stats.route";
import { adminRouter } from "../modules/admin/admin.route";
import { aiRouter } from "../modules/ai/ai.route";
import { reviewRouter } from "../modules/review/review.route";

export function buildRoutes(): Router {
  const router: Router = Router();
  router.use("/users", userRouter);
  router.use("/crops", cropRouter);
  router.use("/batches", batchRouter);
  router.use("/orders", orderRouter);
  router.use("/payments", paymentRouter);
  router.use("/operator", operatorRouter);
  router.use("/admin", adminRouter);
  router.use("/ai", aiRouter);
  router.use("/reviews", reviewRouter);
  return router;
}
