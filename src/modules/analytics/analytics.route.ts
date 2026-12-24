import { Router } from "express";

import { AnalyticsController } from "./analytics.controller";
import { auth } from "../../middlewares/auth";
import { Role } from "../../../prisma/src/generated/prisma/enums";

const router = Router();

router.get(
	"/user-analytics",
	auth(Role.USER),
	AnalyticsController.getUserAnalytics,
);

router.get(
	"/specialist-analytics",
	auth(Role.SPECIALIST),
	AnalyticsController.getSpecialistAnalytics,
);

router.get(
	"/admin-analytics",
	auth(Role.ADMIN, Role.SUPER_ADMIN),
	AnalyticsController.getAdminAnalytics,
);

export const AnalyticsRoutes = router;











