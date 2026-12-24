


import { Router } from "express";
import { periodReportController } from "./periodReport.controller";
import { auth } from "../../middlewares/auth";
import { Role } from "../../../prisma/src/generated/prisma/enums";

const router = Router();

router.use(auth(Role.USER));

router.post(
  "/generate",
  periodReportController.generatePeriodReport
);

export const periodReportRoutes = router;
