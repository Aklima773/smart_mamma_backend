
import cron from "node-cron";

import { periodReminderService } from "./periodReminder.service.js";

export const startPeriodReminderCron = () => {
  const task = cron.schedule(
    "0 8 * * *",
    async () => {
      console.log(
        "Starting SmartMamma period reminder job..."
      );

      try {
        await periodReminderService.runDailyPeriodReminder();
      } catch (error) {
        console.error(
          "SmartMamma period reminder job failed:",
          error
        );
      }
    },
    {
      timezone: "Asia/Dhaka",
    }
  );

  console.log(
    "SmartMamma period reminder cron scheduled for 8:00 AM Asia/Dhaka"
  );

  return task;
};
