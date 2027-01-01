import { Router } from "express";
import { authController } from "./auth.controller.js";

import { AuthValidation } from "./auth.validation.js";
import { validateRequest } from "../../middlewares/validateRequest.js";



const router = Router();

router.post("/login",authController.loginUser)
router.post("/refresh-token", authController.refreshToken)
router.post("/google", authController.googleLogin);
router.post("/forgot-password",
    validateRequest(AuthValidation.ForgotPasswordZodSchema),
     authController.forgotPassword);
router.post("/reset-password", validateRequest(AuthValidation.ResetPasswordZodSchema),
 authController.resetPassword);

 router.post("/logout", authController.logout)

export const authRoutes = router; 