
import { Router } from "express";
import { periodReminderController } from "./periodReminder.controller.js";
import { auth } from "../../middlewares/auth.js";
import { Role } from "../../../prisma/src/generated/prisma/enums.js";


const router = Router();

router.use(auth(Role.USER));

router.get(
  "/reminders",
  periodReminderController.getMyReminders
);

router.patch(
  "/reminders/:reminderId/read",
  periodReminderController.markReminderAsRead
);
export const periodReminderRoutes = router;
