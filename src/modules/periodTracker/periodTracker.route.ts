
import express from "express";
import { periodTrackerController } from "./periodTracker.controller.js";
import { auth } from "../../middlewares/auth.js";
import { Role } from "../../../prisma/src/generated/prisma/enums.js";

const router = express.Router();

// All period tracker routes require an authenticated user.
router.use(auth(Role.USER));

// 1. Create tracker
router.post(
  "/setup",
  periodTrackerController.createPeriodTracker
);

// 2. Get my tracker
router.get(
  "/me",
  periodTrackerController.getMyPeriodTracker
);

// 3. Period history
router.get(
  "/history",
  periodTrackerController.getPeriodHistory
);

// 4. Calendar and predictions
router.get(
  "/calendar",
  periodTrackerController.getCycleCalendar
);

// 5. Add a new period
router.post(
  "/cycles",
  periodTrackerController.createPeriodCycle
);

// 6. Update a period
router.patch(
  "/cycles/:cycleId",
  periodTrackerController.updatePeriodCycle
);

// 7. Save daily tracking
router.post(
  "/daily-log",
  periodTrackerController.createDailyLog
);

// 8. Get daily tracking
router.get(
  "/daily-log",
  periodTrackerController.getDailyLogs
);

// 9. Update settings
router.patch(
  "/settings",
  periodTrackerController.updateTrackingSettings
);

// 10. Cycle insights
router.get(
  "/insights",
  periodTrackerController.getCycleInsights
);



export const periodTrackerRoutes = router;
