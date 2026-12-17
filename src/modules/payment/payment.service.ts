import { IPayment, Payment } from "./payment.model";

export function listMyPayments(buyerEmail: string): Promise<IPayment[]> {
  return Payment.find({ buyerEmail })
    .sort({ createdAt: -1 })
    .lean<IPayment[]>()
    .exec();
}
