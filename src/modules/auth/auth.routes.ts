import { Router } from "express";
import { authController } from "./auth.controller";

import { AuthValidation } from "./auth.validation";
import { validateRequest } from "../../middlewares/validateRequest";



const router = Router();

router.post("/login",
    
    authController.loginUser)
router.post("/refresh-token", authController.refreshToken)
router.post("/google", authController.googleLogin);
router.post("/forgot-password",
    validateRequest(AuthValidation.ForgotPasswordZodSchema),
     authController.forgotPassword);
router.post("/reset-password", validateRequest(AuthValidation.ResetPasswordZodSchema),
 authController.resetPassword);

export const authRoutes = router; 