import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { HttpError } from "../../utils/httpError";
import { IUser } from "../user/user.model";
import { parseCreateOrder, parseOrderStatusFilter } from "./order.validation";
import { createOrder, listMyOrders } from "./order.service";

function requireBuyer(req: Request): IUser {
  if (!req.dbUser) {
    throw new HttpError(401, "Unauthorized");
  }
  return req.dbUser;
}

export const postOrder = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const buyer = requireBuyer(req);
    const payload = parseCreateOrder(req.body);
    const { order, gatewayUrl } = await createOrder(buyer, payload);
    res.status(201).send({ success: true, order, gatewayUrl });
  },
);

export const getMyOrders = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const buyer = requireBuyer(req);
    const status = parseOrderStatusFilter(req.query.status);
    const orders = await listMyOrders(buyer.email, status);
    res.send({ success: true, orders });
  },
);
