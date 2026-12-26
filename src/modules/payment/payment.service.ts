import httpStatus from "http-status";

import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { RequestUser } from "../../middlewares/auth.js";
import { PaymentWhereInput } from "../../../prisma/src/generated/prisma/models.js";
import { Role } from "../../../prisma/src/generated/prisma/enums.js";
import { IQuery } from "../../interfaces/index.js";

const getMyPayments = async (query: IQuery, user: RequestUser) => {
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

	const andConditions: PaymentWhereInput[] = [
		{
			appointment: { userId: user.id },
		},
	];

	const payments = await prisma.payment.findMany({
		where: { AND: andConditions },
		take: limit,
		skip,
		orderBy: { [sortBy]: sortOrder },
		include: {
			appointment: {
				include: {
					specialist: { select: { id: true, name: true, specialization: true } },
					schedule: true,
				},
			},
		},
	});

	const total = await prisma.payment.count({
		where: { AND: andConditions },
	});

	return {
		data: payments,
		meta: {
			page,
			limit,
			total,
			totalPages: Math.ceil(total / limit),
		},
	};
};

const getAllPayments = async (query: IQuery) => {
	const limit = query.limit ? Number(query.limit) : 10;
	const page = query.page ? Number(query.page) : 1;
	const skip = (page - 1) * limit;
	const sortBy = query.sortBy ? query.sortBy : "createdAt";
	const sortOrder = query.sortOrder ? query.sortOrder : "desc";

	const andConditions: PaymentWhereInput[] = [];

	if (query.patientEmail) {
		andConditions.push({
			appointment: {
				user: {
					email: query.email,
				},
			},
		});
	}

	const payments = await prisma.payment.findMany({
		where: { AND: andConditions },
		take: limit,
		skip,
		orderBy: { [sortBy]: sortOrder },
		include: {
			appointment: {
				include: {
					specialist: { select: { id: true, name: true, specialization: true } },
					schedule: true,
				},
			},
		},
	});

	const total = await prisma.payment.count({
		where: { AND: andConditions },
	});

	return {
		data: payments,
		meta: {
			page,
			limit,
			total,
			totalPages: Math.ceil(total / limit),
		},
	};
};

const getSinglePayment = async (paymentId: string, user: RequestUser) => {
	const payment = await prisma.payment.findUnique({
		where: { id: paymentId },
		include: {
			appointment: {
				include: {
					user: {
						select: { id: true,
							 name: true,
							  email: true
							  },
					},
					specialist: { select: { id: true, name: true, specialization: true } },
					schedule: true,
				},
			},
		},
	});

	if (!payment) {
		throw new AppError(httpStatus.NOT_FOUND, "Payment Not Found");
	}

	if (user.role === Role.USER) {
		if (payment.appointment.userId !== user.id) {
			throw new AppError(
				httpStatus.FORBIDDEN,
				"You Are Not Allowed To View This Payment",
			);
		}
	}

	return payment;
};

export const PaymentServices = {
	getAllPayments,
	getMyPayments,
	getSinglePayment,
};
