import express, { Application, NextFunction, Request, Response } from "express";
import cors from "cors";
import { env } from "./config/env";
import { connectDB } from "./config/db";
import { HttpError } from "./utils/httpError";
import { buildRoutes } from "./routes";

export function createApp(): Application {
  const app: Application = express();

  app.use(
    cors({
      origin: (
        origin: string | undefined,
        callback: (err: Error | null, allow?: boolean) => void,
      ): void => {
        if (!origin || env.CLIENT_URLS.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error("Not allowed by CORS"));
      },
      credentials: true,
    }),
  );

  app.use(express.json());
  app.use(express.urlencoded({ extended: true })); // SSLCommerz posts form data

  // make sure DB is connected before any route runs (serverless friendly)
  app.use(
    async (
      _req: Request,
      _res: Response,
      next: NextFunction,
    ): Promise<void> => {
      try {
        await connectDB();
        next();
      } catch (error) {
        next(error);
      }
    },
  );

  app.get("/", (_req: Request, res: Response): void => {
    res.send({ message: "KrishiHaat server is running" });
  });

  app.get("/api/health", (_req: Request, res: Response): void => {
    res.send({ status: "ok", time: new Date().toISOString() });
  });

  app.get("/api/health", (_req: Request, res: Response): void => {
    res.send({ status: "ok", time: new Date().toISOString() });
  });

  app.use("/api", buildRoutes());

  // 404 handler
  // 404 handler
  app.use((req: Request, _res: Response, next: NextFunction): void => {
    next(
      new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`),
    );
  });

  // error handler
  app.use(
    (err: Error, _req: Request, res: Response, _next: NextFunction): void => {
      const status: number = err instanceof HttpError ? err.status : 500;
      res.status(status).send({ success: false, message: err.message });
    },
  );

  return app;
}
