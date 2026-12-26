import { NextFunction, Request, Response, Router } from "express";
import { userController } from "./user.controller.js";
import { auth } from "../../middlewares/auth.js";
import { Role } from "../../../prisma/src/generated/prisma/enums.js";

import { AuthValidation } from "../auth/auth.validation.js";
import { userValidation } from "./user.validation.js";
import { validateRequest } from "../../middlewares/validateRequest.js";
import { authController } from "../auth/auth.controller.js";
import { upload } from "../../lib/multer.js";






const router = Router();



router.post("/register",
    validateRequest(AuthValidation.UserRegistrationZodSchema),
    userController.registerUser)

router.patch("/profile-image",
    auth(Role.SUPER_ADMIN,Role.ADMIN,Role.CONTENT_WRITER,Role.SPECIALIST,Role.USER),
    upload.single("ProfileImage"),
    userController.uploadProfileImage
);

    
router.post(
	"/verify-email",
	validateRequest(userValidation.UserEmailVerifyZodSchema),
	userController.verifyUserEmail,
);

router.get("/me", auth(Role.ADMIN, Role.USER, Role.SUPER_ADMIN, Role.CONTENT_WRITER, Role.SPECIALIST),
userController.getMyProfile

)
router.get("/allusers", auth(Role.ADMIN,Role.SUPER_ADMIN),
userController.getAllUsersProfile

)

router.patch(
    "/:id/role-status",

    auth(Role.ADMIN, Role.SUPER_ADMIN),

    validateRequest(
        userValidation.updateUserRoleStatus
    ),

    userController.updateUserRoleStatus
);
router.put("/my-profile", auth(Role.ADMIN, Role.USER, Role.SUPER_ADMIN, Role.CONTENT_WRITER, Role.SPECIALIST),
userController.updateMyProfile

)
  
export const userRoutes = router;