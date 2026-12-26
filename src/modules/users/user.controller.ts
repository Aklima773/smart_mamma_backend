
import { NextFunction, Request, Response} from "express";   
import httpStatus from "http-status";
import { userService } from "./user.service.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import  jwt  from "jsonwebtoken";
import config from "../../config/index.js";
import { jwtUtils } from "../../utils/jwt.js";
import { prisma } from "../../lib/prisma.js";
import { authService } from "../auth/auth.service.js";
import { AppError } from "../../utils/AppError.js";


const registerUser = catchAsync (async (req: Request, res: Response, next:NextFunction)=>{

    const payload = req.body;

    const user = await userService.registerUserIntoDB(payload);

    sendResponse(res,{
        success: true,
        statusCode: httpStatus.CREATED,
        message: "User registered successfully",
        data:{user}
    })

});


const getMyProfile = catchAsync (async (req: Request, res: Response, next:NextFunction)=>{

     const userId = req.user!.id;

        const result = await userService.getMyProfileFromDB(
            userId
        );

    sendResponse(res, {
        success: true,
        statusCode: httpStatus.OK,
        message: "User Profile fetched succeefully",
        data:result
    })

})

const verifyUserEmail = catchAsync(async (req: Request, res: Response) => {
	const payload = req.body;

	const result = await userService.verifyUserEmail(payload);

	const { accessToken, refreshToken, user } = result;

	res.cookie("accessToken", accessToken, {
		httpOnly: true,
		secure: config.node_env === "development" ? false : true,
		sameSite: config.node_env === "development" ? "lax" : "none",
		maxAge: 1000 * 60 * 60 * 24, // 24 hour or 1 day
	});
	res.cookie("refreshToken", refreshToken, {
		httpOnly: true,
		secure: config.node_env === "development" ? false : true,
		sameSite: config.node_env === "development" ? "lax" : "none",
		maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
	});

	sendResponse(res, {
		statusCode: httpStatus.CREATED,
		success: true,
		message: "Email Verified Successfully",
		data: {
			accessToken,
			refreshToken,
			user,
			
		},
	});
});
const getAllUsersProfile = catchAsync (async (req: Request, res: Response, next:NextFunction)=>{

    const result = await userService.getAllUsersFromDB()

    sendResponse(res, {
        success: true,
        statusCode: httpStatus.OK,
        message: "ALL Users Profile fetched succeefully",
        data: result
    })

})

const updateMyProfile = catchAsync (async (req: Request, res: Response, next:NextFunction)=>{

   const userId = req.user?.id as string;
   const payload = req.body;
   const updatedProfile = await userService.updateMyProfileInDB(userId, payload)

    sendResponse(res, {
        success: true,
        statusCode: httpStatus.OK,
        message: "User Profile update succeefully",
        data: {
            updatedProfile
        }
    })

})

const updateUserRoleStatus = catchAsync(
    async (req: Request, res: Response) => {

        const adminId = req.user!.id;

        const userId = req.params.id as string;

        const result = await userService.updateUserRoleStatusInDB(
            adminId,
            userId,
            req.body
        );

        sendResponse(res, {
            success: true,
            statusCode: httpStatus.OK,
            message: "User role or status updated successfully",
            data: result
        });

    }
);

const uploadProfileImage = catchAsync(
  async (req: Request, res: Response) => {
    console.log("Uploaded file:", req.file);

    if (!req.file) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "No File Provided."
      );
    }

    const userId = req.user?.id;

    if (!userId) {
      throw new AppError(
        httpStatus.UNAUTHORIZED,
        "Unauthorized user"
      );
    }

    const result = await userService.uploadProfileImage(
      req.file.buffer,
      userId
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Profile image uploaded successfully",
      data: result,
    });
  }
);
export const userController ={
    registerUser ,
    getMyProfile,
    updateMyProfile,
    getAllUsersProfile,
    updateUserRoleStatus,
    verifyUserEmail,
    uploadProfileImage
}
   


   

   