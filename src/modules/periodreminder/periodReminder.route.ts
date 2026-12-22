
import { Router } from "express";
import { periodReminderController } from "./periodReminder.controller";
import { auth } from "../../middlewares/auth";


const router = Router();

router.use(auth());

router.get(
  "/reminders",
  periodReminderController.getMyReminders
);

router.patch(
  "/reminders/:reminderId/read",
  periodReminderController.markReminderAsRead
);
export const periodReminderRoutes = router;
