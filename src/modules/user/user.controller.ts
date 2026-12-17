import { NextFunction, Request, Response } from "express";
import { HttpError } from "../../utils/httpError";
import { findUserByEmail } from "./user.service";

export async function getMe(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new HttpError(401, "Unauthorized: token missing");
    }
    const user = await findUserByEmail(req.user.email);
    if (!user) {
      throw new HttpError(401, "Unauthorized: user not found");
    }
    res.send({ success: true, user });
  } catch (error) {
    next(error);
  }
}
