
import { Router } from "express";
import { SpecialistController } from "./specialist.controller";


const router = Router();


router.post(
    "/applySpecialist",
    SpecialistController.applyASSpecialist,
);


export const specialistRoutes = router;