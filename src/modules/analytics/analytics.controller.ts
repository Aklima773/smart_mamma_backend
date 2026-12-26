import type { Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { AnalyticsServices } from "./analytics.service.js";

const getUserAnalytics = catchAsync(async (req: Request, res: Response) => {
	const user = req.user!;

	const result = await AnalyticsServices.getUserAnalytics(user);
	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "User Analytics Retrieved Successfully",
		data: result,
	});
});

const getSpecialistAnalytics = catchAsync(async (req: Request, res: Response) => {
	const user = req.user!;

	const result = await AnalyticsServices.getSpecialistAnalytics(user);
	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "Specialist Analytics Retrieved Successfully",
		data: result,
	});
});

const getAdminAnalytics = catchAsync(async (req: Request, res: Response) => {
	const result = await AnalyticsServices.getAdminAnalytics();
	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "Admin Analytics Retrieved Successfully",
		data: result,
	});
});

export const AnalyticsController = {
	getUserAnalytics,
	getSpecialistAnalytics,
	getAdminAnalytics,
};
