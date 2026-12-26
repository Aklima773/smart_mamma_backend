import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync.js";

import { sendResponse } from "../../utils/sendResponse.js";
import  httpStatus  from 'http-status';
import { SpecialistServices } from "./specialist.service.js";
import { ApplyAsSpecialistValidationZodSchema } from "./specialist.validation.js";
import { AppError } from "../../utils/AppError.js";


const applyASSpecialist = catchAsync(
    async (req: Request, res: Response) => {

        const files= req.files as {
            [fieldname: string]: Express.Multer.File[]
        };
        const resume = files?.["resume"]?.[0] || null;
        const additionalFiles = files?.['additionalFiles'] || [];

        const zodValidationResult = ApplyAsSpecialistValidationZodSchema.safeParse(
		JSON.parse(req.body.data),
	);

	if (!zodValidationResult.success) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			zodValidationResult.error.message,
		);
	}

	const payload = zodValidationResult.data;

        const data = JSON.parse(req.body.data);

        console.log({resume, additionalFiles, payload});

        const result = await SpecialistServices.applyAsSpecialist(
		data,
            resume,
            additionalFiles);

        sendResponse(res, {
            success: true,
            statusCode: httpStatus.OK,
            message: "Applied As Specialist Successfuly",
            data: result
        });

    }
);


const verifySpecialistEmail = catchAsync(async (req: Request, res: Response) => {
	const payload = req.body;

	const result = await SpecialistServices.verifySpecialistEmail(payload);
	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "Specialist Email Verified Successfully",
		data: result,
	});
});

const approveSpecialist = catchAsync(async (req: Request, res: Response) => {
	const payload = req.body;
	const user = req.user!;

	const result = await SpecialistServices.approveSpecialist(payload, user);
	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "Specialist Email Verified Successfully",
		data: result,
	});
});

const getAllSpecialist = catchAsync(async (req: Request, res: Response) => {
	const { data, meta } = await SpecialistServices.getAllSpecialist(req.query);
	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "Specialist Retrieved Successfully",
		data: data,
		meta: meta,
	});
});

const updateSpecialistProfile = catchAsync(async (req: Request, res: Response) => {
	const payload = req.body;
	const user = req.user!;

	const result = await SpecialistServices.updateSpecialistProfile(payload, user);
	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "Specialist Profile Updated Successfully",
		data: result,
	});
});

const getAvailableSpecialistByTodaysSchedule = catchAsync(
	async (req: Request, res: Response) => {
		const { data, meta } =
			await SpecialistServices.getAvailableSpecialistByTodaysSchedule(req.query);
		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: "Today's Available Specialist Retrieved Successfully",
			data,
			meta,
		});
	},
);

const getAllSpecialistsListPublic = catchAsync(
	async (req: Request, res: Response) => {
		const { data, meta } = await SpecialistServices.getAllSpecialistListPublic(
			req.query,
		);
		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: "Specialists Retrieved Successfully",
			data,
			meta,
		});
	},
);

const getSingleSpecialistPublicProfile = catchAsync(
	async (req: Request, res: Response) => {
		const specialistId = req.params.specialistId as string;

		const result = await SpecialistServices.getSingleSpecialistPublicProfile(specialistId);
		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: "Specialist Profile Retrieved Successfully",
			data: result,
		});
	},
);

export const SpecialistController = {
    applyASSpecialist,
    verifySpecialistEmail,
    approveSpecialist,
    getAllSpecialist,
	updateSpecialistProfile,
	getAvailableSpecialistByTodaysSchedule,
	getAllSpecialistsListPublic,
	getSingleSpecialistPublicProfile,
}