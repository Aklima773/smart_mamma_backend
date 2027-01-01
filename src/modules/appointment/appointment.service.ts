import config from "../../config/index.js"
import getBkashIdToken from "../../lib/bkash.js"
import  httpStatus  from 'http-status';
import { prisma } from "../../lib/prisma.js";
import { RequestUser } from "../../middlewares/auth.js";
import { AppointmentStatus, PaymentStatus, Role, ScheduleStatus } from "../../../prisma/src/generated/prisma/enums.js";
import { IBookAppointmentPayload, ICancelAppointmentPayload, IPayAppointmentPayload, IUpdateAppointmentStatusPayload } from "./appointment.interface.js";
import { AppError } from "../../utils/AppError.js";
import { transporter } from "../../lib/nodemailer.js";
import PDFDocument from "pdfkit";
import { AppointmentWhereInput } from "../../../prisma/src/generated/prisma/models.js";

import { isBefore, isSameDay,
	subHours,addMinutes
 } from "date-fns";
import { randomUUID } from "node:crypto";
import { IQuery } from "../../interfaces/index.js";



    const bookAppointment =async(payload: IBookAppointmentPayload, user:RequestUser)=>{

      
   const transactionResult = await prisma.$transaction(async(tx)=>{

    	const appointUser = await prisma.user.findUnique({
			where: { id: user.id },
		});

		if (!appointUser) {
			throw new AppError(httpStatus.NOT_FOUND, "User Profile Not Found");
		}


		const schedule = await prisma.schedule.findUnique({
			where: { id: payload.scheduleId },
			include: { specialist: true },
		});

		if (!schedule || schedule.isDeleted) {
			throw new AppError(httpStatus.NOT_FOUND, "Schedule Not Found");
		}

		if (schedule.status !== ScheduleStatus.PUBLISHED) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"This Schedule Is Not Published Yet",
			);
		}

		const now = new Date();


		if (!isBefore(now, schedule.startDateTime)) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"This Schedule Has Already Started",
			);
		}
	

		const existingAppointment = await tx.appointment.findFirst({
			where: {
				userId: user.id,
				scheduleId: schedule.id,
				
			},
		});

		if (existingAppointment?.status === AppointmentStatus.PENDING) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"You Already Have A Pending Appointment. Please Pay For That",
			);
		}
		if (existingAppointment?.status === AppointmentStatus.CONFIRMED) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"You Already Have A Confirmed Appointment.",
			);
		}
		if (existingAppointment?.status === AppointmentStatus.ONGOING) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"You Already Have A Ongoing Appointment",
			);
		}
		if (existingAppointment?.status === AppointmentStatus.COMPLETED) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"You Already Have Completed An Appointment On This Schedule. Please Try Again Another Day",
			);
		}

		if (schedule.availableSlots === 0) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"This Schedule Is Fully Booked",
			);
		}

		if (!schedule.specialist.consultationFee) {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Specialist Has Not Set A Consultation Fee Yet",
			);
		}

		const amount = schedule.specialist.consultationFee.toString();



     const appointment = await tx.appointment.create({

     data :
          {status: AppointmentStatus.PENDING,
         user: {
            connect: {
                id: user.id,
            },
        },
         specialist: {
            connect: {
                id: schedule.specialistId,
            },
        },
        schedule: {
            connect: {
                id: schedule.id,
            },
        },
			 
            } 
     });

     const bkashIdToken = await getBkashIdToken()

    if(!bkashIdToken){
        throw new Error("No Bkash Access Token Found")
    }
     const callbackURL =
    `${config.bkash_callback_url}/appointment/book-appointment/payment/callback`;

   ;


    const merchantInvoiceNumber = randomUUID();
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
            amount: amount,
            currency: "BDT",
            intent: "sale",
            merchantInvoiceNumber //appointmentId

      
        })


    });

    
   const createResult = await bkashCreatePaymentResponse.json();

console.log("bKash Create HTTP Status:", bkashCreatePaymentResponse.status);
console.log("bKash Create Result:", createResult);

if (
  !bkashCreatePaymentResponse.ok ||
  createResult.statusCode !== "0000" ||
  !createResult.paymentID ||
  !createResult.bkashURL
) {
  throw new AppError(
    httpStatus.BAD_GATEWAY,
    createResult.statusMessage || "bKash payment creation failed"
  );
}

await tx.payment.create({
  data: {
    merchantInvoiceNumber,
    appointmentId: appointment.id,
    amount,
    gatewayResponse: createResult,
    bkashPaymentId: createResult.paymentID,
    payerReference: user.email,
  },
});

return {
  paymentUrl: createResult.bkashURL,
};
   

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
    userId: user.id,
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
			"Specialist Has Not Set A Consultation Fee Yet",
		);
	}

	const amount = existingAppointment.schedule.specialist.consultationFee.toString();
	const bkashIdToken = await getBkashIdToken();

	if (!bkashIdToken) {
		throw new AppError(httpStatus.BAD_GATEWAY, "No Bkash Access Token Found!");
	}
 const merchantInvoiceNumber = randomUUID();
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
				merchantInvoiceNumber, // apppointment id
			}),
		},
	);

	const createResult = await bkashCreatePaymentResponse.json();

console.log("bKash Create HTTP Status:", bkashCreatePaymentResponse.status);
console.log("bKash Create Result:", createResult);

if (
  !bkashCreatePaymentResponse.ok ||
  createResult.statusCode !== "0000" ||
  !createResult.paymentID ||
  !createResult.bkashURL
) {
  throw new AppError(
    httpStatus.BAD_GATEWAY,
    createResult.statusMessage || "bKash payment creation failed"
  );
}

await prisma.payment.create({
  data: {
    merchantInvoiceNumber,
    appointmentId: existingAppointment.id,
    amount: amount,
    gatewayResponse: createResult,
    bkashPaymentId: createResult.paymentID,
    payerReference: user.email,
  },
});

return {
  paymentUrl: createResult.bkashURL,
};
};


const bookAppointmentCallback = async (
  query: Record<string, any>,
) => {
  const paymentId = query.paymentID;
  const callbackStatus = query.status;

  console.log("bKash Callback Received:", {
    paymentId,
    callbackStatus,
  });

  if (!paymentId || !callbackStatus) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Payment ID or payment status is missing",
    );
  }

  // STEP 1: Handle failure or cancellation
  if (
    callbackStatus === "failure" ||
    callbackStatus === "cancel"
  ) {
    const payment = await prisma.payment.findFirst({
      where: {
        bkashPaymentId: paymentId,
      },
    });

    if (payment) {
      await prisma.payment.update({
        where: {
          id: payment.id,
        },
        data: {
          status:
            callbackStatus === "failure"
              ? PaymentStatus.FAILED
              : PaymentStatus.CANCELLED,
        },
      });
    }

    return {
      redirectUrl: `${config.app_url}/dashboard/my-appointments?status=${callbackStatus}`,
    };
  }

  // STEP 2: Handle unknown callback status
  if (callbackStatus !== "success") {
    return {
      redirectUrl: `${config.app_url}/dashboard/my-appointments?status=pending`,
    };
  }

  // STEP 3: Get bKash access token
  const bkashIdToken = await getBkashIdToken();

  if (!bkashIdToken) {
    throw new AppError(
      httpStatus.BAD_GATEWAY,
      "Unable to get bKash access token",
    );
  }

  // STEP 4: Execute payment
  const response = await fetch(
    `${config.bkash_base_url}/tokenized/checkout/execute`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: bkashIdToken,
        "X-APP-Key": config.bkash_app_key,
      },
      body: JSON.stringify({
        paymentID: paymentId,
      }),
    },
  );

  const executeResult = await response.json();

  console.log("bKash Execute HTTP Status:", response.status);
  console.log("bKash Execute Result:", executeResult);

  if (
    !response.ok ||
    executeResult.statusCode !== "0000" ||
    executeResult.transactionStatus !== "Completed"
  ) {
    console.error(
      "bKash payment execution unsuccessful:",
      executeResult,
    );

    return {
      redirectUrl: `${config.app_url}/dashboard/my-appointments?status=failure`,
    };
  }

  // STEP 5: Find payment using bKash paymentID.
  // Do NOT search appointment using merchantInvoiceNumber.
  const transactionResult = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findFirst({
      where: {
        bkashPaymentId: paymentId,
      },
      include: {
        appointment: {
          include: {
            schedule: true,
          },
        },
      },
    });

    if (!payment) {
      throw new AppError(
        httpStatus.NOT_FOUND,
        "Payment record not found for this bKash payment ID",
      );
    }

    const appointment = payment.appointment;

    if (!appointment) {
      throw new AppError(
        httpStatus.NOT_FOUND,
        "Appointment not found for this payment",
      );
    }

    // STEP 6: Prevent duplicate callback processing
    if (payment.status === PaymentStatus.PAID) {
      console.log("Payment already processed:", paymentId);

      return {
        redirectUrl: `${config.app_url}/dashboard/my-appointments?status=success`,
      };
    }

    if (appointment.status !== AppointmentStatus.PENDING) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Appointment is not pending",
      );
    }

    const schedule = appointment.schedule;

    if (schedule.availableSlots <= 0) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "No available slots remaining for this schedule",
      );
    }

    // STEP 7: Calculate serial number
    const alreadyBookedSlots =
      schedule.totalSlots - schedule.availableSlots;

    const serialNumber = alreadyBookedSlots + 1;

    const joiningTime = addMinutes(
      schedule.startDateTime,
      (serialNumber - 1) * 20,
    );

    // STEP 8: Confirm appointment
    await tx.appointment.update({
      where: {
        id: appointment.id,
      },
      data: {
        status: AppointmentStatus.CONFIRMED,
        joiningTime,
        serialNumber,
      },
    });

    // STEP 9: Decrease available slots
    await tx.schedule.update({
      where: {
        id: schedule.id,
      },
      data: {
        availableSlots: {
          decrement: 1,
        },
      },
    });

    // STEP 10: Update payment
    await tx.payment.update({
      where: {
        id: payment.id,
      },
      data: {
        status: PaymentStatus.PAID,
        bkashTrxId: executeResult.trxID,
        paidAt: executeResult.paymentExecuteTime
  ? String(executeResult.paymentExecuteTime)
  : new Date().toISOString(),
        gatewayResponse: executeResult,
      },
    });

    console.log("Appointment successfully confirmed:", appointment.id);

    return {
      redirectUrl: `${config.app_url}/dashboard/my-appointments?status=success`,
    };
  });

  return transactionResult;
};



const cancelAppointment = async (
	payload: ICancelAppointmentPayload,
	user: RequestUser,
) => {
	const transactionResult = await prisma.$transaction(async (tx) => {
		const appointmentId = payload.appointmentId;

		const existingAppointment = await tx.appointment.findUnique({
			where: {
				id: appointmentId,
				user: {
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

		const refundCutOffTime = subHours(startDateTime, 1)

		const isEligibleForRefund = isBefore(now, refundCutOffTime)

		if(isEligibleForRefund){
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

			
		}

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

// DOCTOR ONLY CONFIRMED => ONGOING => COMPLETED
const updateAppointmentStatus = async (
	appointmentId: string,
	payload: IUpdateAppointmentStatusPayload,
	user: RequestUser,
) => {
	const specialist = await prisma.specialist.findUnique({
		where: { userId: user.id },
	});

	if (!specialist) {
		throw new AppError(httpStatus.NOT_FOUND, "Specialist Profile Not Found");
	}

	const appointment = await prisma.appointment.findUnique({
		where: { id: appointmentId, specialistId: specialist.id },
	});

	if (!appointment) {
		throw new AppError(httpStatus.NOT_FOUND, "Appointment Not Found");
	}

	if (appointment.status === AppointmentStatus.COMPLETED) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"Appointment is already completed",
		);
	}

	if (appointment.status === AppointmentStatus.CANCELLED) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"Appointment is already cancelled",
		);
	}
	if (appointment.status === AppointmentStatus.PENDING) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"Appointment is Pending. You can change the status after appointment is confirmed",
		);
	}

	if (appointment.status === AppointmentStatus.CONFIRMED) {
		if (payload.status !== "ONGOING") {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Confirmed Appointment Must Be Ongoing At First",
			);
		}

		await prisma.appointment.update({
			where: {
				id: appointment.id,
			},
			data: {
				status: AppointmentStatus.ONGOING,
			},
		});
	}

	if (appointment.status === AppointmentStatus.ONGOING) {
		if (payload.status !== "COMPLETED") {
			throw new AppError(
				httpStatus.BAD_REQUEST,
				"Ongoing Appointment Must Be Complted.",
			);
		}

		await prisma.appointment.update({
			where: {
				id: appointment.id,
			},
			data: {
				status: AppointmentStatus.COMPLETED,
			},
		});
	}

	const updatedAppointment = await prisma.appointment.findUnique({
		where: {
			id: appointment.id,
		},
	});

	return updatedAppointment;
};

//patient appointments
const getMyAppointments = async (query: IQuery, user: RequestUser) => {
	const limit = query.limit ? Number(query.limit) : 10;
	const page = query.page ? Number(query.page) : 1;
	const skip = (page - 1) * limit;
	const sortBy = query.sortBy ? query.sortBy : "createdAt";
	const sortOrder = query.sortOrder ? query.sortOrder : "desc";

	const appointUser = await prisma.user.findUnique({
		where: { id: user.id },
	});

	if (!appointUser) {
		throw new AppError(httpStatus.NOT_FOUND, "AppointUser Profile Not Found");
	}

	const andConditions: AppointmentWhereInput[] = [
		{
			userId: user.id,
		},
	];

	if (query.status) {
		andConditions.push({ status: query.status });
	}

	const appointments = await prisma.appointment.findMany({
		where: { AND: andConditions },
		take: limit,
		skip,
		orderBy: { [sortBy]: sortOrder },
		include: {
			specialist: { select: { id: true, name: true, specialization: true } },
			schedule: true,
			payment: true,
		},
	});

	const total = await prisma.appointment.count({
		where: { AND: andConditions },
	});

	return {
		data: appointments,
		meta: {
			page,
			limit,
			total,
			totalPages: Math.ceil(total / limit),
		},
	};
};

//doctor appointments
const getSpecialistAppointments = async (query: IQuery, user: RequestUser) => {
	const limit = query.limit ? Number(query.limit) : 10;
	const page = query.page ? Number(query.page) : 1;
	const skip = (page - 1) * limit;
	const sortBy = query.sortBy ? query.sortBy : "createdAt";
	const sortOrder = query.sortOrder ? query.sortOrder : "desc";

	const specialist = await prisma.specialist.findUnique({
		where: { userId: user.id },
	});

	if (!specialist) {
		throw new AppError(httpStatus.NOT_FOUND, "specialist Profile Not Found");
	}

	const andConditions: AppointmentWhereInput[] = [
		{
			specialistId: specialist.id,
		},
	];

	if (query.status) {
		andConditions.push({ status: query.status });
	}

	const appointments = await prisma.appointment.findMany({
		where: { AND: andConditions },
		take: limit,
		skip,
		orderBy: { [sortBy]: sortOrder },
		include: {
			user: {
				select: { id: true, name: true, email: true, contactNumber: true },
			},
			schedule: true,
			payment: true,
		},
	});

	const total = await prisma.appointment.count({
		where: { AND: andConditions },
	});

	return {
		data: appointments,
		meta: {
			page,
			limit,
			total,
			totalPages: Math.ceil(total / limit),
		},
	};
};

//admin super admin
const getAllAppointments = async (query: IQuery) => {
	const limit = query.limit ? Number(query.limit) : 10;
	const page = query.page ? Number(query.page) : 1;
	const skip = (page - 1) * limit;
	const sortBy = query.sortBy ? query.sortBy : "createdAt";
	const sortOrder = query.sortOrder ? query.sortOrder : "desc";

	const andConditions: AppointmentWhereInput[] = [];

	if (query.status) {
		andConditions.push({ status: query.status });
	}

	if (query.specialistId) {
		andConditions.push({ specialistId: query.specialistId });
	}

	if (query.userId) {
		andConditions.push({ userId: query.userId });
	}

	if (query.specialistEmail) {
		andConditions.push({
			specialist: {
				email: query.specialistEmail,
			},
		});
	}
	if (query.userEmail) {
		andConditions.push({
			user: {
				email: query.userEmail,
			},
		});
	}

	const appointments = await prisma.appointment.findMany({
		where: { AND: andConditions },
		take: limit,
		skip,
		orderBy: { [sortBy]: sortOrder },
		include: {
			user: { select: { id: true, name: true, email: true } },
			specialist: { select: { id: true, name: true, specialization: true } },
			schedule: true,
			payment: true,
		},
	});

	const total = await prisma.appointment.count({
		where: { AND: andConditions },
	});

	return {
		data: appointments,
		meta: {
			page,
			limit,
			total,
			totalPages: Math.ceil(total / limit),
		},
	};
};

// for all loggedin user
const getSingleAppointment = async (
	appointmentId: string,
	user: RequestUser,
) => {
	const appointment = await prisma.appointment.findUnique({
		where: { id: appointmentId },
		include: {
			user: { select: { id: true, name: true, email: true } },
			specialist: {
				select: { id: true, name: true, specialization: true, userId: true },
			},
			schedule: true,
			payment: true,
		},
	});

	if (!appointment) {
		throw new AppError(httpStatus.NOT_FOUND, "Appointment Not Found");
	}

	if (user.role === Role.USER) {
		if (appointment.userId !== user.id) {
			throw new AppError(
				httpStatus.FORBIDDEN,
				"You Are Not Allowed To View This Appointment",
			);
		}
	}
	if (user.role === Role.SPECIALIST) {
		if (appointment.specialist.userId !== user.id) {
			throw new AppError(
				httpStatus.FORBIDDEN,
				"You Are Not Allowed To View This Appointment",
			);
		}
	}

	return appointment;
};

export const appointmentService ={
  bookAppointment,
  bookAppointmentCallback,
  payAppointment,
  cancelAppointment,
  updateAppointmentStatus,
	getMyAppointments,
	getSpecialistAppointments,
	getAllAppointments,
	getSingleAppointment,
}