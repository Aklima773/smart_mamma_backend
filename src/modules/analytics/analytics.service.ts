import httpStatus from "http-status";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { AppointmentStatus, PaymentStatus, ScheduleStatus, SpecialistVerificationStatus } from "../../../prisma/src/generated/prisma/enums.js";
import { RequestUser } from "../../middlewares/auth.js";

const getAdminAnalytics = async () => {
	//total doctors

	const totalSpecialist = await prisma.specialist.count({
		where: {
			isDeleted: false,
		},
	});

	const totalPendingDoctorApplications = await prisma.specialist.count({
		where: {
			isDeleted: false,
			verificationStatus:SpecialistVerificationStatus.PENDING,
		},
	});

	const totalApprovedDoctors = await prisma.specialist.count({
		where: {
			isDeleted: false,
			verificationStatus: SpecialistVerificationStatus.APPROVED,
		},
	});
	const totalRejectedDoctors = await prisma.specialist.count({
		where: {
			isDeleted: false,
			verificationStatus: SpecialistVerificationStatus.REJECTED,
		},
	});

	const totalPatients = await prisma.user.count({
		where: { isDeleted: false },
	});

	const totalAppointments = await prisma.appointment.count();

	const totalCompletedAppointments = await prisma.appointment.count({
		where: { status: AppointmentStatus.COMPLETED },
	});

	const totalCancelledAppointments = await prisma.appointment.count({
		where: { status: AppointmentStatus.CANCELLED },
	});

	const totalRefundResult = await prisma.payment.aggregate({
		where: {
			status: PaymentStatus.PAID,
		},
		_sum: {
			amount: true,
		},
	});

	const totalRefunded = totalRefundResult._sum.amount?.toNumber() || 0;

	const totalRevenueResult = await prisma.payment.aggregate({
		where: {
			status: PaymentStatus.PAID,
		},
		_sum: {
			amount: true,
		},
	});

	const totalRevenue =
		(totalRevenueResult._sum.amount?.toNumber() || 0) - totalRefunded;

	return {
		totalSpecialist,
		totalPendingDoctorApplications,
		totalApprovedDoctors,
		totalRejectedDoctors,
		totalPatients,
		totalAppointments,
		totalCompletedAppointments,
		totalCancelledAppointments,
		totalRevenue,
		totalRefunded,
	};
};
const getUserAnalytics = async (user: RequestUser) => {
	const appointUser = await prisma.user.findUnique({
		where: { id: user.id },
	});

	if (!appointUser) {
		throw new AppError(httpStatus.NOT_FOUND, "Appoint User Profile Not Found");
	}

	const totalAppointments = await prisma.appointment.count({
		where: { userId: user.id },
	});

	const upcomingAppointments = await prisma.appointment.count({
		where: { userId: user.id, status: AppointmentStatus.CONFIRMED },
	});

	const completedAppointments = await prisma.appointment.count({
		where: { userId: user.id, status: AppointmentStatus.COMPLETED },
	});

	const cancelledAppointments = await prisma.appointment.count({
		where: { userId: user.id, status: AppointmentStatus.CANCELLED },
	});

	const totalAmountSpentResult = await prisma.payment.aggregate({
		where: {
			appointment: {
				userId: user.id,
			},
			status: PaymentStatus.PAID,
		},
		_sum: {
			amount: true,
		},
	});

	const totalAmountSpent = totalAmountSpentResult._sum.amount?.toNumber() || 0;

	const totalRefundedResult = await prisma.payment.aggregate({
		where: {
			appointment: {
				userId: user.id,
			},
			status: PaymentStatus.REFUNDED,
		},
		_sum: {
			amount: true,
		},
	});

	const totalRefunded = totalRefundedResult._sum.amount?.toNumber() || 0;

	return {
		totalAppointments,
		upcomingAppointments,
		completedAppointments,
		cancelledAppointments,
		totalAmountSpent,
		totalRefunded,
	};
};
const getSpecialistAnalytics = async (user: RequestUser) => {
	const specialist = await prisma.specialist.findUnique({
		where: { userId: user.id },
	});

	if (!specialist) {
		throw new AppError(httpStatus.NOT_FOUND, "Specialist Profile Not Found");
	}

	const totalSchedules = await prisma.schedule.count({
		where: { specialistId: specialist.id, isDeleted: false },
	});

	const publishedSchedules = await prisma.schedule.count({
		where: {
			specialistId: specialist.id,
			isDeleted: false,
			status: ScheduleStatus.PUBLISHED,
		},
	});

	const totalAppointments = await prisma.appointment.count({
		where: { specialistId: specialist.id },
	});

	const upcomingAppointments = await prisma.appointment.count({
		where: { specialistId: specialist.id, status: AppointmentStatus.CONFIRMED },
	});

	const ongoingAppointments = await prisma.appointment.count({
		where: { specialistId: specialist.id, status: AppointmentStatus.ONGOING },
	});

	const completedAppointments = await prisma.appointment.count({
		where: { specialistId: specialist.id, status: AppointmentStatus.COMPLETED },
	});

	const cancelledAppointments = await prisma.appointment.count({
		where: { specialistId: specialist.id, status: AppointmentStatus.CANCELLED },
	});

	const totalSpecialistRefundedResult = await prisma.payment.aggregate({
		where: {
			appointment: {
				specialistId: specialist.id,
			},
			status: PaymentStatus.REFUNDED,
		},
		_sum: {
			amount: true,
		},
	});

	const totalSpecialistRefunded =
		totalSpecialistRefundedResult._sum.amount?.toNumber() || 0;

	const totalSpecialistEarningsResult = await prisma.payment.aggregate({
		where: {
			appointment: {
				specialistId: specialist.id,
			},
			status: PaymentStatus.PAID,
		},
		_sum: {
			amount: true,
		},
	});

	const totalSpecialistEarnings =
		(totalSpecialistEarningsResult._sum.amount?.toNumber() || 0) -
		totalSpecialistRefunded;

	return {
		totalSchedules,
		publishedSchedules,
		totalAppointments,
		upcomingAppointments,
		ongoingAppointments,
		completedAppointments,
		cancelledAppointments,
		totalSpecialistEarnings,
		totalSpecialistRefunded,
	};
};

export const AnalyticsServices = {
	getAdminAnalytics,
	getUserAnalytics,
	getSpecialistAnalytics,
};
