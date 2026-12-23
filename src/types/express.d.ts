/// <reference types="node" />
import { IUser } from "../modules/user/user.model";

declare global {
  namespace Express {
    interface Request {
      user?: { email: string };
      dbUser?: IUser;
    }
  }
}

export {};
