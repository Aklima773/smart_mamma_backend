import { prisma } from "./prisma.js";
import {
  Role,
  SpecialistVerificationStatus,
} from "../../prisma/src/generated/prisma/enums.js";
import cron from "node-cron";

// 1. Actual deletion service
export const deleteUnverifiedSpecialists = async () => {
  try {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    const deletedSpecialist = await prisma.user.deleteMany({
      where: {
        role: Role.SPECIALIST,
        emailVerified: false,
        createdAt: {
          lt: oneHourAgo,
        },
        specialist: {
          verificationStatus: SpecialistVerificationStatus.PENDING,
        },
      },
    });

    if (deletedSpecialist.count > 0) {
      console.log(
        `Cron: Deleted ${deletedSpecialist.count} unverified Specialist applications older than 1 hour`,
      );
    }

    return deletedSpecialist.count;
  } catch (error) {
    console.error(
      "Cron: Failed to delete unverified Specialist applications",
      error,
    );

    throw error;
  }
};

// 2. Cron scheduler
export const scheduleDeleteUnverifiedSpecialists = () => {
  cron.schedule("*/10 * * * *", async () => {
    console.log("Cron: Checking unverified Specialist applications...");

    try {
      const count = await deleteUnverifiedSpecialists();

      console.log(`Cron: Cleanup completed. Deleted ${count} specialists.`);
    } catch (error) {
      console.error("Cron: Specialist cleanup failed:", error);
    }
  });

  console.log("Unverified Specialist cleanup scheduled (every 10 minutes)");
};