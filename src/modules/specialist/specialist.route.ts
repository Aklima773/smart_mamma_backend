import { Router } from "express";
import { upload } from "../../lib/multer.js";
import { SpecialistController } from "./specialist.controller.js";
import { auth } from "../../middlewares/auth.js";
import { Role } from "../../../prisma/src/generated/prisma/enums.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { UpdateSpecialistProfileValidationZodSchema } from "./specialist.validation.js";


const router = Router();

router.post(
	"/apply-as-specialist",
	
	upload.fields([
		{
			name: "resume",
			maxCount: 1,
		},

		{
			name: "additionalFiles",
			maxCount: 10,
		},
	]),
	SpecialistController.applyASSpecialist,
);
router.post(
	"/apply-as-specialist/verify-email",
	SpecialistController.verifySpecialistEmail,
);
router.patch(
	"/approve-specialist",
	auth(Role.ADMIN, Role.SUPER_ADMIN),
	SpecialistController.approveSpecialist,
);
router.get(
	"/all-specialist",
	auth(Role.ADMIN, Role.SUPER_ADMIN),
	SpecialistController.getAllSpecialist,
);

router.patch(
	"/update-my-profile",
	auth(Role.SPECIALIST),
	validateRequest(UpdateSpecialistProfileValidationZodSchema),
	SpecialistController.updateSpecialistProfile,
);


router.get(
	"/public/available-today",
	SpecialistController.getAvailableSpecialistByTodaysSchedule,
);

router.get("/public/all-specialists", SpecialistController.getAllSpecialistsListPublic);

router.get("/public/:specialistId", SpecialistController.getSingleSpecialistPublicProfile);

export const SpecialistRoutes = router;
