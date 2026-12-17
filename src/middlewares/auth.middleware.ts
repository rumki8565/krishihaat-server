import { NextFunction, Request, RequestHandler, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../config/env";
import { HttpError } from "../utils/httpError";
import { UserRole } from "../utils/constants";
import { findUserByEmail } from "../modules/user/user.service";

function extractToken(header: string | undefined): string | null {
  if (!header || !header.startsWith("Bearer ")) {
    return null;
  }
  const token: string = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

// 401 if there is no token or it is invalid / expired
export const verifyToken: RequestHandler = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const token: string | null = extractToken(req.headers.authorization);
  if (!token) {
    next(new HttpError(401, "Unauthorized: token missing"));
    return;
  }

  try {
    const decoded: string | JwtPayload = jwt.verify(token, env.JWT_SECRET);
    if (typeof decoded === "string" || typeof decoded.email !== "string") {
      next(new HttpError(401, "Unauthorized: invalid token"));
      return;
    }
    req.user = { email: decoded.email.toLowerCase() };
    next();
  } catch {
    next(new HttpError(401, "Unauthorized: invalid or expired token"));
  }
};

// builds a middleware that loads the user from the DB and checks the role
function requireRole(role: UserRole): RequestHandler {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!req.user) {
        next(new HttpError(401, "Unauthorized: token missing"));
        return;
      }
      const dbUser = await findUserByEmail(req.user.email);
      if (!dbUser) {
        next(new HttpError(401, "Unauthorized: user not found"));
        return;
      }
      if (dbUser.role !== role) {
        next(new HttpError(403, `Forbidden: ${role} access only`));
        return;
      }
      req.dbUser = dbUser;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const verifyUser: RequestHandler = requireRole("user");
export const verifyOperator: RequestHandler = requireRole("operator");
export const verifyAdmin: RequestHandler = requireRole("admin");

// use AFTER verifyOperator: creating / changing a batch needs a verified operator
export const verifyVerifiedOperator: RequestHandler = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  if (!req.dbUser || req.dbUser.role !== "operator") {
    next(new HttpError(403, "Forbidden: operator access only"));
    return;
  }
  if (!req.dbUser.isVerified) {
    next(
      new HttpError(
        403,
        "Forbidden: your operator account is not verified yet",
      ),
    );
    return;
  }
  next();
};
