import { Router } from "express";

import { auth } from "../../middlewares/auth";
import { Role } from "../../../prisma/src/generated/prisma/enums";
import { AppointmentController } from "./appointment.controller";




const router = Router();

router.post("/book-appointment",auth(Role.USER), AppointmentController.bookAppointment )

router.get("/book-appointment/payment/callback",AppointmentController.bookAppointmentCallback)

router.post(
	"/pay-appointment",
	auth(Role.USER),
	AppointmentController.payAppointment,
);

router.post(
	"/cancel-appointment",
	auth(Role.USER, Role.ADMIN, Role.SUPER_ADMIN),
	AppointmentController.cancelAppointment,
);
export const appointmentRoutes = router; 