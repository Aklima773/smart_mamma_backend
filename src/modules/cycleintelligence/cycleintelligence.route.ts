
import { Router } from "express";
import { auth } from "../../middlewares/auth.js";
import { Role } from "../../../prisma/src/generated/prisma/enums.js";
import { cycleIntelligenceController } from "./cycleintelligence.controller.js";

const router = Router();

router.use(auth(Role.USER));

router.get(
  "/intelligence",
  cycleIntelligenceController.getCycleIntelligence
);

export const cycleIntelligenceRoutes = router;
