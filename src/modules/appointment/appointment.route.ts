import { Router } from "express";
import {
	BookAppointmentValidationZodSchema,
	UpdateAppointmentStatusValidationZodSchema,
} from "./appointment.validation.js";
import { auth } from "../../middlewares/auth.js";
import { Role } from "../../../prisma/src/generated/prisma/enums.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { AppointmentController } from "./appointment.controller.js";

const router = Router();

router.post(
	"/book-appointment",
	auth(Role.USER),
	validateRequest(BookAppointmentValidationZodSchema),
	AppointmentController.bookAppointment,
);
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

//book appointment callback url
router.get(
	"/book-appointment/payment/callback",
	AppointmentController.bookAppointmentCallback,
);

// console.log("Auth:", typeof auth(Role.SPECIALIST));

// console.log(
//   "Validation:",
//   typeof validateRequest(UpdateAppointmentStatusValidationZodSchema)
// );

// console.log(
//   "Controller:",
//   typeof AppointmentController.updateAppointmentStatus
// );

router.patch(
	"/update-status/:appointmentId",
	auth(Role.SPECIALIST),
	validateRequest(UpdateAppointmentStatusValidationZodSchema),
	AppointmentController.updateAppointmentStatus,
);

router.get(
	"/my-appointments",
	auth(Role.USER),
	AppointmentController.getMyAppointments,
);

router.get(
	"/specialist-appointments",
	auth(Role.SPECIALIST),
	AppointmentController.getSpecialistAppointments,
);

router.get(
	"/all-appointments",
	auth(Role.ADMIN, Role.SUPER_ADMIN),
	AppointmentController.getAllAppointments,
);

router.get(
	"/:appointmentId",
	auth(Role.USER, Role.SPECIALIST, Role.ADMIN, Role.SUPER_ADMIN),
	AppointmentController.getSingleAppointment,
);

export const appointementRoutes = router;
