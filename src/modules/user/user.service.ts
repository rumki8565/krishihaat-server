import { IUser, User } from "./user.model";

export function findUserByEmail(email: string): Promise<IUser | null> {
  return User.findOne({ email: email.toLowerCase() }).lean<IUser>().exec();
}
