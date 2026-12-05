import config from "../../config"
import getBkashIdToken from "../../lib/bkash"
import  httpStatus  from 'http-status';
import { prisma } from "../../lib/prisma";
import { RequestUser } from "../../middlewares/auth";
import { AppointmentStatus, PaymentStatus } from "../../../prisma/src/generated/prisma/enums";
import { IBookAppointmentPayload, ICancelAppointmentPayload, IPayAppointmentPayload } from "./appointment.interface";
import { AppError } from "../../utils/AppError";


    const bookAppointment =async(payload: IBookAppointmentPayload, user:RequestUser)=>{

      
   const transactionResult = await prisma.$transaction(async(tx)=>{

    	const appointUser = await prisma.user.findUnique({
			where: { id: user.id },
		});

		if (!appointUser) {
			throw new AppError(httpStatus.NOT_FOUND, "User Profile Not Found");
		}

     const appointment = await tx.appointment.create({

     data :
          {       status: AppointmentStatus.PENDING,
        userId: appointUser.id,
        specialistId: payload.specialistId,
        scheduleId: payload.scheduleId,
			 
            } 
     });

     const bkashIdToken = await getBkashIdToken()

    if(!bkashIdToken){
        throw new Error("No Bkash Access Token Found")
    }
     const callbackURL =
    `${config.bkash_callback_url}/appointment/book-appointment/payment/callback`;

    console.log("Callback URL:", callbackURL);
    const bkashCreatePaymentResponse = await fetch(`${config.bkash_base_url}/tokenized/checkout/create`,{
        method:"POST",
        headers:{
            "Content-Type":"application/json",
            Accept:"application/json",
            Authorization: bkashIdToken,
            "X-APP-Key": config.bkash_app_key
        },

        body: JSON.stringify({
            // agreementID:'TokenizedMerchant01L3IKB6H1565072174986',
            mode: "0011",
            // payerReference: "01723888888",
            payerReference: user.email,
            callbackURL: `${config.bkash_callback_url}/appointment/book-appointment/payment/callback`,
            merchantAssociationInfo: "MI05MID54RF09123456One",
            amount: "12000",
            currency: "BDT",
            intent: "sale",
            merchantInvoiceNumber: appointment.id , //appointmentId

      
        })


    });

    
    const bkashCreatePaymentResult = await bkashCreatePaymentResponse.json();

    //payment model create

    const payment = await tx.payment.create({

        data:{
            merchantInvoiceNumber: bkashCreatePaymentResult.merchantInvoiceNumber,
            appointmentId: appointment.id,
            amount: "1200",
            gatewayResponse: bkashCreatePaymentResult,
            bkashPaymentId: bkashCreatePaymentResult.paymentID,
            payerReference: user.email
    
        }
    })
    
    return{
        paymentUrl:bkashCreatePaymentResult.bkashURL
    }
   

   });

   return transactionResult;
   


}

const payAppointment = async (
	payload: IPayAppointmentPayload,
	user: RequestUser,
) => {
	const appointmentId = payload.appointmentId;

	const existingAppointment = await prisma.appointment.findUnique({
		where: {
			id: appointmentId,
		},
		include: {
			schedule: {
				include: {
					specialist: true,
				},
			},
		},
	});

	if (!existingAppointment) {
		throw new AppError(httpStatus.NOT_FOUND, "Appointment Does Not Exists");
	}

	if (existingAppointment.status !== "PENDING") {
		throw new AppError(httpStatus.BAD_REQUEST, "Appointment Is Not Pending!");
	}

	

	if (!existingAppointment.schedule.specialist.consultationFee) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			"Doctor Has Not Set A Consultation Fee Yet",
		);
	}

	const amount = existingAppointment.schedule.specialist.consultationFee.toString();
	const bkashIdToken = await getBkashIdToken();

	if (!bkashIdToken) {
		throw new AppError(httpStatus.BAD_GATEWAY, "No Bkash Access Token Found!");
	}

	const bkashCreatePaymentResponse = await fetch(
		`${config.bkash_base_url}/tokenized/checkout/create`,
		{
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Accept: "application/json",
				Authorization: bkashIdToken,
				"X-App-Key": config.bkash_app_key,
			},
			body: JSON.stringify({
				mode: "0011",
				// payerReference: "0123456789", //user email or phone number
				payerReference: user.email, //user email or phone number
				callbackURL: `${config.bkash_callback_url}/appointment/book-appointment/payment/callback`,
				amount: amount,
				currency: "BDT",
				intent: "sale",
				// merchantInvoiceNumber: "Inv4" // apppointment id
				merchantInvoiceNumber: existingAppointment.id, // apppointment id
			}),
		},
	);

	const bkashCreatePaymentResult = await bkashCreatePaymentResponse.json();

	await prisma.payment.update({
		where: {
			appointmentId: existingAppointment.id,
		},

		data: {
			merchantInvoiceNumber: bkashCreatePaymentResult.merchantInvoiceNumber,
			gatewayResponse: bkashCreatePaymentResult,
			bkashPaymentId: bkashCreatePaymentResult.paymentID,
		},
	});

	return {
		paymentUrl: bkashCreatePaymentResult.bkashURL,
	};
};

const bookAppointmentCallback= async(query : Record<string, any>) =>{

    const transactionResult = await prisma.$transaction(async(tx)=>{



        const paymentId = query.paymentID

    if(!paymentId){
        throw new Error("payment Id Missing")
    }

    const status = query.status

    if(!status){
        throw new Error("Payment Status is Missing")
    }

    const bkashIdToken = await getBkashIdToken();
    if(!bkashIdToken){
        throw new Error("No Bkash Access Token Found")
    }

    const executedPaymentResponse = await fetch(`${config.bkash_base_url}/tokenized/checkout/execute`,{
        method:"POST",
          headers:{
            "Content-Type":"application/json",
            Accept:"application/json",
            Authorization: bkashIdToken,
            "X-APP-Key": config.bkash_app_key
        },

        body :JSON.stringify({
            paymentID : paymentId
        })
    })

    const executedPaymentResult = await executedPaymentResponse.json()

    console.log({executedPaymentResponse})

    if(status === "success"){

        await tx.appointment.update({
            where:{
                id: executedPaymentResult.merchantInvoiceNumber
            },
            data:{
                status: AppointmentStatus.CONFIRMED
            }
        });

        await tx.payment.update({
            where:{
                appointmentId: executedPaymentResult.merchantInvoiceNumber,
                bkashPaymentId: paymentId
            },
            data:{

                status: PaymentStatus.PAID,
                bkashTrxId: executedPaymentResult.trxID,
                paidAt: executedPaymentResult.paymentExecuteTime,
                gatewayResponse: executedPaymentResult
            }
        })
        return {
          
            redirectUrl: `${config.app_url}/dashboard/my-appointments?status=success`
        }
    }

    else if(status === "failure"){

           await tx.payment.update({
            where:{
                bkashPaymentId: paymentId
            },
            data:{

                status: PaymentStatus.FAILED,
                gatewayResponse: executedPaymentResult
            }
        })
        return {
          
            redirectUrl: `${config.app_url}/dashboard/my-appointments?status=failure`
        }
    }

    else if(status === "cancel"){
           await tx.payment.update({
            where:{
            
                bkashPaymentId: paymentId
            },
            data:{

                status: PaymentStatus.CANCELLED,
                gatewayResponse: executedPaymentResult
            }
        })
        return {
            redirectUrl: `${config.app_url}/dashboard/my-appointments?status=cancel`
        }
    }
    else{
      return {
           executedPaymentResult,
            redirectUrl: `${config.app_url}/dashboard/my-appointments`
    }
    }

   
    });

    return transactionResult;

  
}


const cancelAppointment = async (
	payload: ICancelAppointmentPayload,
	user: RequestUser,
) => {
	const transactionResult = await prisma.$transaction(async (tx) => {
		const appointmentId = payload.appointmentId;

		const existingAppointment = await tx.appointment.findUnique({
			where: {
				id: appointmentId,
				patient: {
					email: user.email,
				},
			},
			include: {
				payment: true,
				schedule: true,
			},
		});

		if (!existingAppointment) {
			throw new AppError(httpStatus.NOT_FOUND, "Appointment Does Not Exists");
		}

		if (
			existingAppointment.status === "ONGOING" ||
			existingAppointment.status === "COMPLETED"
		) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Appointment Ongoing or Completed",
			);
		}

		if (existingAppointment.status === "CANCELLED") {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Appointment Already Cancelled",
			);
		}

		const updatedAppointment = await tx.appointment.update({
			where: {
				id: existingAppointment.id,
			},
			data: {
				status: AppointmentStatus.CANCELLED,
			},
		});

		await prisma.schedule.update({
			where: {
				id: existingAppointment.schedule.id,
			},
			data: {
				availableSlots: { increment: 1 },
			},
		});

		// refund process
		const now = new Date();
		const startDateTime = existingAppointment.schedule.startDateTime; // 25 August : 3:00 PM

		// After 2:00 Pm => no refund
		// must cancel before  2:00 PM
		// const refundCutOffTime = subHours(startDateTime, 1);

		// now >  refuncCutOff Time => no refund
		// now < refundCutOff Time => refund eligible
		// const isEligibleForRefund = isBefore(now, refundCutOffTime);

		// if (isEligibleForRefund) {
			
		// }

        const bkashIdToken = await getBkashIdToken();

			if (!bkashIdToken) {
				throw new AppError(
					httpStatus.BAD_GATEWAY,
					"No Bkash Access Token Found!",
				);
			}

			const bkashRefundPaymentResponse = await fetch(
				`${config.bkash_base_url}/tokenized/checkout/payment/refund`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Accept: "application/json",
						Authorization: bkashIdToken,
						"X-App-Key": config.bkash_app_key,
					},
					body: JSON.stringify({
						paymentID: existingAppointment.payment?.bkashPaymentId,
						trxID: existingAppointment.payment?.bkashTrxId,
						amount: existingAppointment.payment?.amount.toString(),
						sku: "Appointment Cancellation",
						reason: "Patient Cancelled The Appointment",
					}),
				},
			);

			const bkashRefundPaymentResult = await bkashRefundPaymentResponse.json();

			await tx.payment.update({
				where: {
					appointmentId: existingAppointment.id,
				},
				data: {
					refundTrxId: bkashRefundPaymentResult.refundTrxID,
					refundedAt: bkashRefundPaymentResult.completedTime,
					refundAmount: bkashRefundPaymentResult.amount,
					refundReason: "Patient Cancelled The Appointment",
					status: PaymentStatus.REFUNDED,
					gatewayResponse: bkashRefundPaymentResult,
				},
			});

		const newPaymentInfo = await prisma.payment.findUnique({
			where: {
				appointmentId: existingAppointment.id,
			},
		});

		return {
			appointment: updatedAppointment,
			payment: newPaymentInfo,
		};
	});

	return transactionResult;
};


export const appointmentService ={
  bookAppointment,
  bookAppointmentCallback,
  payAppointment,
  cancelAppointment
}