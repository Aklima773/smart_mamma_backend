import { Router } from "express";
import { GeneralSessionController } from "./generalSession.controller.js";
import { auth } from "../../middlewares/auth.js";
import { Role } from "../../../prisma/src/generated/prisma/enums.js";
import { uploadSessionVideo } from "../../lib/multer.js";

const router = Router();

router.get("/general-session",  GeneralSessionController.getPublicSessions);

router.get("/general-session/slug/:slug", GeneralSessionController.getSessionBySlug);


//get by specialist id
router.get("/general-session/specialist/:specialistId", GeneralSessionController.getSessionsBySpecialistId);


router.post(
  "/apply-coupon/:sessionId",
  auth(Role.USER),
  GeneralSessionController.applySessionCoupon
);
// LOGGED USER
router.get("/my/enrollments", auth(Role.USER, Role.SPECIALIST, Role.ADMIN, Role.SUPER_ADMIN), GeneralSessionController.getMyEnrollments);

// SPECIALIST / ADMIN
router.get(
  "/specialist/mine",
  auth(Role.SPECIALIST),
  GeneralSessionController.getSpecialistSessions
);

router.post(
  "/create-session",
  auth(Role.SPECIALIST, Role.ADMIN, Role.SUPER_ADMIN),
  uploadSessionVideo.fields([
    { name: "video", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 },
  ]),
  GeneralSessionController.createSession
);

router.patch(
  "/:id",
  auth(Role.SPECIALIST, Role.ADMIN, Role.SUPER_ADMIN),
  GeneralSessionController.updateStatus
);

router.delete(
  "/:id",
  auth(Role.SPECIALIST, Role.ADMIN, Role.SUPER_ADMIN),
  GeneralSessionController.deleteSession
);

export const GeneralSessionRoutes = router;