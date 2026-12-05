
import { NextFunction, Request, Response} from "express";   
import httpStatus from "http-status";

import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import { appointmentService } from "./appointment.service";




const bookAppointment = catchAsync (async (req: Request, res: Response, next:NextFunction)=>{

    const payload = req.body;
    const user = req.user!;


    const result = await appointmentService.bookAppointment(payload, user)
   

    sendResponse(res,{
        success: true,
        statusCode: httpStatus.CREATED,
        message: "Appointment create successfully",
        data:result
    })

});

const bookAppointmentCallback= catchAsync (async (req: Request, res: Response, next:NextFunction)=>{

    console.log(req.query, "req.query");
     console.log("Callback route is working");
        console.log(req.query, "req.query");

    const {redirectUrl} = await appointmentService.bookAppointmentCallback(req.query);
   

res.redirect(redirectUrl)
    sendResponse(res,{
        success: true,
        statusCode: httpStatus.OK,
        message: "Appointment create successfully",
        data:res
    })

});


const payAppointment = catchAsync(async (req: Request, res: Response) => {
	const payload = req.body;
	const user = req.user!;

	const result = await appointmentService.payAppointment(payload, user);
	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "Appointment Payment Initiated Successfully",
		data: result,
	});
});
const cancelAppointment = catchAsync(async (req: Request, res: Response) => {
	const payload = req.body;
	const user = req.user!;

	const result = await appointmentService.cancelAppointment(payload, user);
	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "Appointment Cancelled And Refunded Successfully",
		data: result,
	});
});


export const AppointmentController= {
    bookAppointment,
    bookAppointmentCallback,
    payAppointment,
    cancelAppointment
};





   

   