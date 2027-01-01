
import { NextFunction, Request, Response} from "express";   
import httpStatus from "http-status";

import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { appointmentService } from "./appointment.service.js";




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


const bookAppointmentCallback = catchAsync(
    async (req: Request, res: Response) => {
        console.log("========== BKASH CALLBACK ==========");
        console.log("Query:", req.query);
        console.log("Payment ID:", req.query.paymentID);
        console.log("Status:", req.query.status);

        const { redirectUrl } =
            await appointmentService.bookAppointmentCallback(req.query);

        console.log("Redirect URL:", redirectUrl);

        return res.redirect(redirectUrl);
    }
);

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
const updateAppointmentStatus = catchAsync(
	async (req: Request, res: Response) => {
		const appointmentId = req.params.appointmentId as string;
		const payload = req.body;
		const user = req.user!;

		const result = await appointmentService.updateAppointmentStatus(
			appointmentId,
			payload,
			user,
		);
		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: "Appointment Status Updated Successfully",
			data: result,
		});
	},
);

const getMyAppointments = catchAsync(async (req: Request, res: Response) => {
	const user = req.user!;

	const { data, meta } = await appointmentService.getMyAppointments(
		req.query,
		user,
	);
	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "Appointments Retrieved Successfully",
		data,
		meta,
	});
});

const getSpecialistAppointments = catchAsync(
	async (req: Request, res: Response) => {
		const user = req.user!;

		const { data, meta } = await appointmentService.getSpecialistAppointments(
			req.query,
			user,
		);
		sendResponse(res, {
			statusCode: httpStatus.OK,
			success: true,
			message: "Appointments Retrieved Successfully",
			data,
			meta,
		});
	},
);

const getAllAppointments = catchAsync(async (req: Request, res: Response) => {
	const { data, meta } = await appointmentService.getAllAppointments(
		req.query,
	);
	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "Appointments Retrieved Successfully",
		data,
		meta,
	});
});

const getSingleAppointment = catchAsync(async (req: Request, res: Response) => {
	const appointmentId = req.params.appointmentId as string;
	const user = req.user!;

	const result = await appointmentService.getSingleAppointment(
		appointmentId,
		user,
	);
	sendResponse(res, {
		statusCode: httpStatus.OK,
		success: true,
		message: "Appointment Retrieved Successfully",
		data: result,
	});
});


export const AppointmentController= {
    bookAppointment,
    bookAppointmentCallback,
    payAppointment,
    cancelAppointment,
    updateAppointmentStatus,
	getMyAppointments,
	getSpecialistAppointments,
	getAllAppointments,
	getSingleAppointment,
};





   

   