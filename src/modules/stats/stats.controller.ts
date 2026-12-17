import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { HttpError } from "../../utils/httpError";
import { getAdminStats, getOperatorStats, getUserStats } from "./stats.service";

// the email always comes from the verified token user, never from the request
export const operatorStats = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.dbUser) {
      throw new HttpError(401, "Unauthorized");
    }
    const stats = await getOperatorStats(req.dbUser.email);
    res.send({ success: true, stats });
  },
);

export const userStats = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.dbUser) {
      throw new HttpError(401, "Unauthorized");
    }
    const stats = await getUserStats(req.dbUser.email);
    res.send({ success: true, stats });
  },
);

export const adminStats = asyncHandler(
  async (_req: Request, res: Response): Promise<void> => {
    const stats = await getAdminStats();
    res.send({ success: true, stats });
  },
);
