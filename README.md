# KrishiHaat Server

REST API for **KrishiHaat**, the farm-to-home harvest pre-order platform. Built with Express.js, TypeScript and MongoDB (Mongoose), in a **feature-based modular structure**.

## Live links

|                   |                                                                |
| ----------------- | -------------------------------------------------------------- |
| Live API          | https://krishihaat-server-snowy.vercel.app (try `/api/health`) |
| Live site         | https://krishihaat-client-topaz.vercel.app                     |
| Client repository | https://github.com/rumki8565/krishihaat-client                 |
| Server repository | https://github.com/rumki8565/krishihaat-server                 |

![Home page](docs/krishihaat.png)

## Admin and test credentials

| Role                | Email                    | Password     |
| ------------------- | ------------------------ | ------------ |
| Admin               | admin@krishihaat.com     | Admin1234    |
| Operator (verified) | operator1@krishihaat.com | Operator1234 |
| User (buyer)        | buyer1@krishihaat.com    | Buyer1234    |

(More demo accounts are listed in the client README.) Stripe runs in test mode: card `4242 4242 4242 4242`.

## Key features

- Modules: `user`, `crop`, `batch`, `order`, `payment`, `ai`, `review`, `stats`, `admin`, each with its own route, controller, service and (where it owns data) Mongoose model
- 5 collections as specified (`users` through BetterAuth, `crops`, `batches`, `orders`, `payments`) plus `reviews` for the optional rating feature
- JWT verification and role middlewares: `verifyToken`, `verifyUser`, `verifyOperator`, `verifyAdmin`, plus a verified-operator rule for creating and changing batches. A missing or invalid token gives **401**, and a wrong role gives **403**. Data is always filtered by the email from the token, never by an email in the URL or body
- Batch business rules enforced on the server (open-only edits, no stock below the kilograms sold, status transitions, delete protection, active crops only)
- The order total is always calculated on the server
- **Stripe Checkout** payments verified with Stripe before an order is confirmed, with a signed **webhook** as a backup path
- **No overselling:** the stock is reduced with one atomic, conditional `findOneAndUpdate` (`availableKg >= quantity`). If the kilograms are gone, the order becomes `cancelled` / `refund_pending` and the `VALID` payment record is kept
- Search, filter, sort and pagination done in MongoDB
- Statistics built with MongoDB aggregation pipelines (`$match`, `$group`, `$sum`, `$lookup`)
- **Gemini AI** module (key only on the server): a Harvest Assistant that receives real batches and crops in its prompt, and a batch description writer

## AI features (Google Gemini)

The Gemini API key is read only from the server's environment, and the client never calls Gemini directly.

- `POST /api/ai/chat` (buyers) is the **Harvest Assistant**. A system instruction keeps it on KrishiHaat topics. On every request the server loads the open batches and active crops from MongoDB and puts them in the prompt, so it recommends only batches that really exist. The response contains the answer and the recommended batches, which the client shows as cards. Failures return friendly messages, including when the free limit is reached.
- `POST /api/ai/batch-description` (operators) writes a short batch description from a crop, a district and a few keywords, in English or Bangla.

## Challenges completed

1. Server-side search, filter and sort (`GET /api/batches`)
2. Token verification and role-based middlewares
3. Server-side pagination (`page`, `limit`, `total`, `totalPages`)
4. No overselling (atomic conditional stock update)

## API overview

| Access                                     | Endpoints                                                                                                                                                                                                                                                |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public                                     | `GET /api/health`, `GET /api/crops`, `GET /api/batches` (`search`, `category`, `district`, `sort`, `page`, `limit`), `GET /api/batches/:id`, `GET /api/reviews/batch/:batchId`, `POST /api/payments/webhook` (Stripe signature)                          |
| Any signed-in user                         | `GET /api/users/me`                                                                                                                                                                                                                                      |
| Buyer (`verifyToken`, `verifyUser`)        | `POST /api/orders`, `GET /api/orders/my`, `GET /api/orders/my/stats`, `GET /api/orders/tran/:tranId`, `GET /api/payments/my`, `POST /api/payments/confirm`, `POST /api/payments/cancel`, `POST /api/ai/chat`, `POST /api/reviews`, `GET /api/reviews/my` |
| Operator (`verifyToken`, `verifyOperator`) | `GET /api/batches/my`, `GET /api/batches/:id/orders`, `GET /api/operator/stats`, `POST /api/ai/batch-description`                                                                                                                                        |
| Verified operator                          | `POST /api/batches`, `PATCH /api/batches/:id`, `DELETE /api/batches/:id`, `PATCH /api/batches/:id/status`                                                                                                                                                |
| Admin (`verifyToken`, `verifyAdmin`)       | `POST/PATCH/DELETE /api/crops`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/verify`, `GET /api/admin/batches`, `GET /api/admin/payments`, `GET /api/admin/stats`                                                                                 |

## Tech stack

Node.js · Express.js · TypeScript · MongoDB with Mongoose · JWT · Stripe · Google Gemini

## Packages used (server)

`express`, `mongoose`, `cors`, `dotenv`, `jsonwebtoken`, `stripe`, `@google/genai`, `typescript`, `tsx`, `@types/node`, `@types/express`, `@types/cors`, `@types/jsonwebtoken`

## Run it locally

```bash
git clone https://github.com/rumki8565/krishihaat-server.git
cd krishihaat-server
npm install
cp .env.example .env   # then fill in the values
npm run dev            # http://localhost:5000
```

| Script          | What it does                                                                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run dev`   | start with hot reload                                                                                                                                        |
| `npm run build` | compile TypeScript                                                                                                                                           |
| `npm start`     | run the compiled server                                                                                                                                      |
| `npm run seed`  | fill the database with crops, batches, orders, payments and reviews (needs the demo accounts, which the client project creates with `npm run seed:accounts`) |

Environment variables (see `.env.example`): `MONGODB_URI`, `CLIENT_URLS` (CORS allowed origins), `CLIENT_URL` (where Stripe returns the buyer), `JWT_SECRET` (must equal the client's), `STRIPE_SECRET_KEY`, `STRIPE_CURRENCY`, `STRIPE_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`.

## Notes

- **Stripe is used instead of SSLCommerz**, as instructed by the mentor. The payment flow is the same: the server creates the order as `pending` / `unpaid` with a unique transaction id, verifies the payment with the gateway, then confirms the order and writes a `VALID` record, or writes a `FAILED` / `CANCELLED` record.
- The `ai` module stores no data: it reads the crop and batch models.
- Deployed on Vercel (Express zero-configuration). The database connection is cached per instance and a failed connection is never remembered.
