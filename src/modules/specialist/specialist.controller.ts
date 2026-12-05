import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { SpecialistServices } from "./specialist.service";
import { sendResponse } from "../../utils/sendResponse";
import  httpStatus  from 'http-status';

const applyASSpecialist = catchAsync(
    async (req: Request, res: Response) => {

        

        const result = await SpecialistServices.applyAsSpecialist(
           
        );

        sendResponse(res, {
            success: true,
            statusCode: httpStatus.OK,
            message: "User role or status updated successfully",
            data: result
        });

    }
);


export const SpecialistController = {
    applyASSpecialist
}