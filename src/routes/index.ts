import { Router } from "express";
import { userRouter } from "../modules/user/user.route";
import { cropRouter } from "../modules/crop/crop.route";

export function buildRoutes(): Router {
  const router: Router = Router();
  router.use("/users", userRouter);
  router.use("/crops", cropRouter);
  return router;
}
