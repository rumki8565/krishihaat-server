import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.middleware";
import { getMe } from "./user.controller";

export const userRouter: Router = Router();

userRouter.get("/me", verifyToken, getMe);
