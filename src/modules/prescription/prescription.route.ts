import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { Role } from "../../../prisma/src/generated/prisma/enums";
import { validateRequest } from "../../middlewares/validateRequest";
import { CreatePrescriptionValidationZodSchema } from "./prescription.validation";
import { PrescriptionController } from "./prescription.controller";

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
