import { QueryFilter } from "mongoose";
import { Batch, IBatch } from "../batch/batch.model";
import { IPayment, Payment } from "../payment/payment.model";
import { IUser, User } from "../user/user.model";
import { HttpError } from "../../utils/httpError";
import {
  BatchStatus,
  PaymentRecordStatus,
  UserRole,
} from "../../utils/constants";

const USER_FIELDS =
  "name email image role phone district address farmName isVerified createdAt";

export function listAllUsers(role: UserRole | undefined): Promise<IUser[]> {
  const filter: QueryFilter<IUser> = role !== undefined ? { role } : {};
  return User.find(filter)
    .select(USER_FIELDS)
    .sort({ createdAt: -1 })
    .lean<IUser[]>()
    .exec();
}

export async function setOperatorVerification(
  id: string,
  isVerified: boolean,
): Promise<IUser> {
  // only operators have a verification status
  const updated: IUser | null = await User.findOneAndUpdate(
    { _id: id, role: "operator" },
    { $set: { isVerified } },
    { new: true },
  )
    .select(USER_FIELDS)
    .lean<IUser>()
    .exec();

  if (!updated) {
    throw new HttpError(404, "Operator not found");
  }
  return updated;
}

export function listAllBatches(
  status: BatchStatus | undefined,
): Promise<IBatch[]> {
  const filter: QueryFilter<IBatch> = status !== undefined ? { status } : {};
  return Batch.find(filter).sort({ createdAt: -1 }).lean<IBatch[]>().exec();
}

export interface PaymentsResult {
  payments: IPayment[];
  totalValidRevenue: number;
}

export async function listAllPayments(
  status: PaymentRecordStatus | undefined,
): Promise<PaymentsResult> {
  const filter: QueryFilter<IPayment> = status !== undefined ? { status } : {};

  const [payments, revenueRows] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }).lean<IPayment[]>().exec(),
    // the total of valid revenue is shown above the table, whatever the filter is
    Payment.aggregate<{ total: number }>([
      { $match: { status: "VALID" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
  ]);

  return { payments, totalValidRevenue: revenueRows[0]?.total ?? 0 };
}
