
import app from "./app.js";
import { prisma } from "./lib/prisma.js";
import config from "./config/index.js";
import { redisClient } from "./lib/redis.js";

import {
  seedSuperAdmin,
  seedTesterAdmin,
  seedTesterSpecialist,
} from "./utils/seed.js";

import {
  deleteUnverifiedSpecialists,
  scheduleDeleteUnverifiedSpecialists,
} from "./lib/corn.js";

import { startPeriodReminderCron } from "./modules/periodreminder/periodReminder.cron.js";

const PORT = Number(process.env.PORT) || config.port || 5000;

async function runBackgroundTask(
  name: string,
  task: () => Promise<unknown>
) {
  try {
    await task();
    console.log(`${name} initialized successfully`);
  } catch (error) {
    console.error(`${name} initialization failed:`, error);
  }
}

async function main() {
  try {
    // 1. Database connection (required)
    await prisma.$connect();
    console.log("Connected to the database successfully");

    // 2. Redis connection
    try {
      await redisClient.connect();
      console.log("Redis connected successfully");
    } catch (error) {
      console.error("Redis connection failed:", error);
      console.warn("Continuing without Redis. Redis-dependent features may be unavailable.");
    }

    // 3. Seed default accounts
    await seedSuperAdmin();
    await seedTesterAdmin();
    await seedTesterSpecialist();

    // 4. Start HTTP server
    const server = app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server is running on port ${PORT}`);
    });

    // 5. Initialize background tasks independently
    void runBackgroundTask(
      "Unverified specialist cleanup",
      () => deleteUnverifiedSpecialists()
    );

    void runBackgroundTask(
      "Unverified specialist scheduler",
      () => scheduleDeleteUnverifiedSpecialists()
    );

    void runBackgroundTask(
      "Period reminder cron",
      () => startPeriodReminderCron()
    );

    server.on("error", (error) => {
      console.error("HTTP server error:", error);
    });

  } catch (error) {
    console.error("Critical server startup error:", error);

    await prisma.$disconnect().catch(console.error);

    process.exit(1);
  }
}

main();
