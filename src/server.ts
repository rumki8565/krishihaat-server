import { createApp } from "./app";
import { env } from "./config/env";
import { connectDB } from "./config/db";

async function startServer(): Promise<void> {
  await connectDB();
  const app = createApp();
  app.listen(env.PORT, (): void => {
    console.log(`KrishiHaat server running on port ${env.PORT}`);
  });
}

startServer().catch((error: Error): void => {
  console.error("Failed to start server:", error.message);
  process.exit(1);
});
