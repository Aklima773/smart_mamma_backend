
import app from "./app.js";
import { prisma } from "./lib/prisma.js";
import config from "./config/index.js";
import { redisClient } from "./lib/redis.js";
import { transporter } from "./lib/nodemailer.js";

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

const PORT = Number(process.env.PORT) || Number(config.port) || 5000;
const HOST = "0.0.0.0";

async function main() {
  try {
    // 1. Connect PostgreSQL
    await prisma.$connect();
    console.log("Connected to the database successfully");

    // 2. Start Express immediately
    const server = app.listen(PORT, HOST, () => {
      console.log(`Server is running on ${HOST}:${PORT}`);
    });

    // 3. Redis connection (non-blocking)
    redisClient
      .connect()
      .then(() => {
        console.log("Redis connected successfully");
      })
      .catch((error) => {
        console.error("Redis connection failed:", error);
      });

    // 4. SMTP verification (non-blocking)
    transporter
      .verify()
      .then(() => {
        console.log("Nodemailer connected successfully");
      })
      .catch((error) => {
        console.error("Nodemailer connection failed:", error.message);
      });

    // 5. Database seeds
    await seedSuperAdmin();
    await seedTesterAdmin();
    await seedTesterSpecialist();

    // 6. Scheduled jobs
    await deleteUnverifiedSpecialists();
    await scheduleDeleteUnverifiedSpecialists();
    await startPeriodReminderCron();

    console.log("SmartMamma backend initialization completed");

    // Graceful shutdown
    const shutdown = async () => {
      console.log("Shutting down server...");

      server.close();

      try {
        await redisClient.quit();
      } catch (error) {
        console.error("Redis shutdown error:", error);
      }

      await prisma.$disconnect();

      process.exit(0);
    };

    process.on("SIGTERM", shutdown);
    process.on("SIGINT", shutdown);

  } catch (error) {
    console.error("Error starting the server:", error);

    await prisma.$disconnect();

    process.exit(1);
  }
}

main();
