import { Router } from "express";
import { userRouter } from "../modules/user/user.route";

export function buildRoutes(): Router {
  const router: Router = Router();
  router.use("/users", userRouter);
  return router;
}
