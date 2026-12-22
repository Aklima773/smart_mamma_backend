
import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { Role } from "../../../prisma/src/generated/prisma/enums";
import { cycleIntelligenceController } from "./cycleintelligence.controller";

const router = Router();

router.use(auth(Role.USER));

router.get(
  "/intelligence",
  cycleIntelligenceController.getCycleIntelligence
);

export const cycleIntelligenceRoutes = router;
