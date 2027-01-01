import { NextFunction, Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync.js";
import { authService } from "./auth.service.js";
import { sendResponse } from "../../utils/sendResponse.js";
import httpStatus from "http-status";
import config from "../../config/index.js";

const loginUser = catchAsync(async (req:Request, res:Response, next:NextFunction)=>{

    const payload = req.body;

    const {accessToken, refreshToken} = await authService.loginUser(payload);

    res.cookie("accessToken", accessToken,{
        httpOnly: true,
        secure: config.node_env === "development" ? false : true,
        sameSite: config.node_env === "development" ? "lax" : "none",
        maxAge: 1000 * 60 * 60 * 24
    })

     res.cookie("refreshToken", refreshToken,{
        httpOnly: true,
           secure: config.node_env === "development" ? false : true,
        sameSite: config.node_env === "development" ? "lax" : "none",
        maxAge: 1000 * 60 * 60 * 24 * 7
    })

    

    sendResponse(res,{
        success: true,
        statusCode: httpStatus.OK,
        message: "User Logged in Successfully",
        data: {accessToken, refreshToken}
    })


})

const googleLogin = catchAsync(async (req: Request, res: Response) => {
	const payload = req.body;

	const result = await authService.googleLogin(payload);

	const { accessToken, refreshToken } = result;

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
		statusCode: httpStatus.OK,
		success: true,
		message: "New tokens generated successfully",
		data: {
			accessToken,
			refreshToken,
		},
	});
});

const refreshToken = catchAsync(async (req:Request, res:Response, next:NextFunction)=>{

   const refreshToken = req.cookies.refreshToken;

   const {accessToken} = await authService.refreshToken(refreshToken);
   
   res.cookie("accessToken", accessToken,{
        httpOnly: true,
        secure: false,
        sameSite: "none",
        maxAge: 1000 * 60 * 60 * 24
    })

   sendResponse(res,
    {
        success: true,
        statusCode : httpStatus.OK,
        message: "Token Refreshed Successfully",
        data: {
            accessToken
        }
    }
   )


})

const forgotPassword = catchAsync(async (req: Request, res: Response) => {
	const payload = req.body;

	await authService.forgotPassword(payload);

	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: `OTP Sent To Email : ${payload.email}`,
		data: null,
	});
});


const resetPassword = catchAsync(async (req: Request, res: Response) => {
	const payload = req.body;

	await authService.resetPassword(payload);

	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "Password Changed Successfully",
		data: null,
	});
});

const logout = catchAsync(async (req: Request, res: Response) => {
	
    res.clearCookie("accessToken"),
    res.clearCookie("refreshToken"),

	

	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "User Logout Successfully",
		data: null,
	});
});
export const authController ={
    loginUser,
    refreshToken,
    googleLogin,
    forgotPassword,
    resetPassword ,
    logout
}