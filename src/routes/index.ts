import { Router } from "express";
import { userRouter } from "../modules/user/user.route";
import { cropRouter } from "../modules/crop/crop.route";
import { batchRouter } from "../modules/batch/batch.route";

export function buildRoutes(): Router {
  const router: Router = Router();
  router.use("/users", userRouter);
  router.use("/crops", cropRouter);
  router.use("/batches", batchRouter);
  return router;
}
