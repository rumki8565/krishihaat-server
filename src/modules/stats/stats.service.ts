import { Batch } from "../batch/batch.model";
import { Order } from "../order/order.model";
import { Payment } from "../payment/payment.model";
import { User } from "../user/user.model";

export interface OperatorStats {
  totalBatches: number;
  openBatches: number;
  totalKgSold: number;
  totalRevenue: number;
}

export interface UserStats {
  totalOrders: number;
  activeOrders: number;
  totalKgPurchased: number;
  totalSpent: number;
}

export interface CategoryRevenue {
  category: string;
  revenue: number;
  orders: number;
}

export interface MonthlyRevenue {
  month: string;
  revenue: number;
  orders: number;
}

export interface AdminStats {
  totalUsers: number;
  totalOperators: number;
  pendingOperators: number;
  totalBatches: number;
  totalRevenue: number;
  revenueByCategory: CategoryRevenue[];
  revenueByMonth: MonthlyRevenue[];
}

export async function getOperatorStats(
  operatorEmail: string,
): Promise<OperatorStats> {
  const [batchRows, revenueRows] = await Promise.all([
    Batch.aggregate<{
      totalBatches: number;
      openBatches: number;
      totalKgSold: number;
    }>([
      { $match: { operatorEmail } },
      {
        $group: {
          _id: null,
          totalBatches: { $sum: 1 },
          openBatches: {
            $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] },
          },
          // kg of a cancelled batch are refunded, so they do not count as sold
          totalKgSold: {
            $sum: {
              $cond: [
                { $ne: ["$status", "cancelled"] },
                { $subtract: ["$totalKg", "$availableKg"] },
                0,
              ],
            },
          },
        },
      },
    ]),
    Payment.aggregate<{ total: number }>([
      { $match: { operatorEmail, status: "VALID" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
  ]);

  return {
    totalBatches: batchRows[0]?.totalBatches ?? 0,
    openBatches: batchRows[0]?.openBatches ?? 0,
    totalKgSold: batchRows[0]?.totalKgSold ?? 0,
    totalRevenue: revenueRows[0]?.total ?? 0,
  };
}

export async function getUserStats(buyerEmail: string): Promise<UserStats> {
  const rows = await Order.aggregate<{
    totalOrders: number;
    activeOrders: number;
    totalKgPurchased: number;
    totalSpent: number;
  }>([
    // pending orders never reached the payment page result, so they are not counted
    { $match: { buyerEmail, status: { $ne: "pending" } } },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        activeOrders: {
          $sum: {
            $cond: [{ $in: ["$status", ["confirmed", "dispatched"]] }, 1, 0],
          },
        },
        totalKgPurchased: {
          $sum: {
            $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$quantityKg", 0],
          },
        },
        totalSpent: {
          $sum: {
            $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$totalAmount", 0],
          },
        },
      },
    },
  ]);

  return {
    totalOrders: rows[0]?.totalOrders ?? 0,
    activeOrders: rows[0]?.activeOrders ?? 0,
    totalKgPurchased: rows[0]?.totalKgPurchased ?? 0,
    totalSpent: rows[0]?.totalSpent ?? 0,
  };
}

export async function getAdminStats(): Promise<AdminStats> {
  const [userRows, totalBatches, revenueRows, categoryRows, monthRows] =
    await Promise.all([
      User.aggregate<{ _id: string; count: number; pending: number }>([
        {
          $group: {
            _id: "$role",
            count: { $sum: 1 },
            pending: {
              $sum: {
                $cond: [
                  { $eq: [{ $ifNull: ["$isVerified", false] }, false] },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      Batch.countDocuments({}),
      Payment.aggregate<{ total: number }>([
        { $match: { status: "VALID" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Payment.aggregate<{ _id: string; revenue: number; orders: number }>([
        { $match: { status: "VALID" } },
        {
          $lookup: {
            from: "batches",
            localField: "batchId",
            foreignField: "_id",
            as: "batch",
          },
        },
        { $unwind: "$batch" },
        {
          $group: {
            _id: "$batch.category",
            revenue: { $sum: "$amount" },
            orders: { $sum: 1 },
          },
        },
        { $sort: { revenue: -1 } },
      ]),
      Payment.aggregate<{ _id: string; revenue: number; orders: number }>([
        { $match: { status: "VALID" } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
            revenue: { $sum: "$amount" },
            orders: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

  const userRow = userRows.find((row) => row._id === "user");
  const operatorRow = userRows.find((row) => row._id === "operator");

  return {
    totalUsers: userRow?.count ?? 0,
    totalOperators: operatorRow?.count ?? 0,
    pendingOperators: operatorRow?.pending ?? 0,
    totalBatches,
    totalRevenue: revenueRows[0]?.total ?? 0,
    revenueByCategory: categoryRows.map((row) => ({
      category: row._id,
      revenue: row.revenue,
      orders: row.orders,
    })),
    revenueByMonth: monthRows.map((row) => ({
      month: row._id,
      revenue: row.revenue,
      orders: row.orders,
    })),
  };
}
