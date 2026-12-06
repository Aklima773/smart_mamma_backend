import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";

import { sendResponse } from "../../utils/sendResponse";
import  httpStatus  from 'http-status';
import { SpecialistServices } from "./specialist.service";
import { ApplyAsSpecialistValidationZodSchema } from "./specialist.validation";
import { AppError } from "../../utils/AppError";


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


export const SpecialistController = {
    applyASSpecialist
}