import { Router } from "express";
import { auth } from "../../middlewares/auth.js";
import { Role } from "../../../prisma/src/generated/prisma/enums.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { CreatePrescriptionValidationZodSchema } from "./prescription.validation.js";
import { PrescriptionController } from "./prescription.controller.js";

const router = Router();

router.post(
	"/create-prescription",
	auth(Role.SPECIALIST),
	validateRequest(CreatePrescriptionValidationZodSchema),
	PrescriptionController.createPrescription,
);

router.get(
	"/:appointmentId",
	auth(Role.USER, Role.SPECIALIST, Role.ADMIN, Role.SUPER_ADMIN),
	PrescriptionController.getSinglePrescription,
);

export const PrescriptionRoutes = router;
