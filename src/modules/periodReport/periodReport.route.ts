import { Router } from "express";
import { periodReportController } from "./periodReport.controller.js";
import { auth } from "../../middlewares/auth.js";
import { Role } from "../../../prisma/src/generated/prisma/enums.js";

const router = Router();

router.use(auth(Role.USER));

router.post(
  "/generate",
  periodReportController.generatePeriodReport
);

export const periodReportRoutes = router;
