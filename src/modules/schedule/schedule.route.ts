import { Router } from "express";
import { Role } from "../../../prisma/src/generated/prisma/enums.js";
import { auth } from "../../middlewares/auth.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { CreateScheduleValidationZodSchema, UpdateScheduleValidationZodSchema } from "./schedule.validation.js";
import { ScheduleController } from "./schedule.controller.js";


const router = Router();

router.post(
	"/create-schedule",
	auth(Role.SPECIALIST),
	validateRequest(CreateScheduleValidationZodSchema),
	ScheduleController.createSchedule,
);

router.get(
	"/my-schedules",
	auth(Role.SPECIALIST),
	ScheduleController.getMySchedules,
);

router.get(
	"/all-schedules",
	// auth(Role.ADMIN, Role.SUPER_ADMIN),
	ScheduleController.getAllSchedules,
);

router.get("/todays-schedule", ScheduleController.getTodaysSchedules);

router.patch(
	"/update-schedule/:scheduleId",
	auth(Role.SPECIALIST),
	validateRequest(UpdateScheduleValidationZodSchema),
	ScheduleController.updateSchedule,
);

router.patch(
	"/publish-schedule/:scheduleId",
	auth(Role.SPECIALIST),
	ScheduleController.publishSchedule,
);

router.get(
	"/:scheduleId",
	auth(Role.SPECIALIST, Role.ADMIN, Role.SUPER_ADMIN),
	ScheduleController.getScheduleById,
);

router.delete(
	"/:scheduleId",
	auth(Role.SPECIALIST),
	ScheduleController.deleteSchedule,
);

export const ScheduleRoutes = router;
