
import { Router } from "express";
import { SpecialistController } from "./specialist.controller";
import { upload } from "../../lib/multer";


const router = Router();


router.post(
    "/apply-as-specialist",
    upload.fields([
        {
            name: "resume",
            maxCount:1
        },
        {
            name: "additionalsFiles",
            maxCount: 10
        }
    ]),
    SpecialistController.applyASSpecialist,
);


export const specialistRoutes = router;