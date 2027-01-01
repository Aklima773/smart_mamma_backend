
import httpStatus from "http-status";

import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";

import { RequestUser } from "../../middlewares/auth.js";
import { ScheduleWhereInput } from "../../../prisma/src/generated/prisma/models.js";
import { ScheduleStatus } from "../../../prisma/src/generated/prisma/enums.js";

import { differenceInMinutes } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

import {
	ICreateSchedulePayload,
	IUpdateSchedulePayload,
} from "./schedule.interface.js";

import { IQuery } from "../../interfaces/index.js";

// All schedule dates and times use Bangladesh timezone.
const APP_TIMEZONE = "Asia/Dhaka";

// Returns the UTC instants corresponding to Bangladesh local midnight
// and the next Bangladesh local midnight.
const getDayRange = (date: Date) => {
	const today = formatInTimeZone(date, APP_TIMEZONE, "yyyy-MM-dd");

	const [year, month, day] = today.split("-").map(Number);

	const nextDate = new Date(Date.UTC(year, month - 1, day + 1));

	const tomorrow = formatInTimeZone(nextDate, "UTC", "yyyy-MM-dd");

	return {
		startOfDay: fromZonedTime(
			`${today}T00:00:00`,
			APP_TIMEZONE,
		),
		startOfNextDay: fromZonedTime(
			`${tomorrow}T00:00:00`,
			APP_TIMEZONE,
		),
	};
};

// Checks whether both date-times belong to the same Bangladesh calendar day.
const isSameBangladeshDay = (startDateTime: Date, endDateTime: Date) => {
	const startDate = formatInTimeZone(
		startDateTime,
		APP_TIMEZONE,
		"yyyy-MM-dd",
	);

	const endDate = formatInTimeZone(
		endDateTime,
		APP_TIMEZONE,
		"yyyy-MM-dd",
	);

	return startDate === endDate;
};

const createSchedule = async (
	payload: ICreateSchedulePayload,
	user: RequestUser,
) => {
	const specialist = await prisma.specialist.findUnique({
		where: { userId: user.id },
	});

	if (!specialist) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Specialist Profile Not Found",
		);
	}

	// Validate the schedule date according to Bangladesh timezone.
	if (
		!isSameBangladeshDay(
			payload.startDateTime,
			payload.endDateTime,
		)
	) {
		throw new AppError(
			httpStatus.CONFLICT,
			"Start Date Time And End Date Time Must Be On The Same Day",
		);
	}

	if (
		payload.startDateTime.getTime() >=
		payload.endDateTime.getTime()
	) {
		throw new AppError(
			httpStatus.CONFLICT,
			"Start Date Time Must Be Before End Date Time",
		);
	}

	// Get Bangladesh local day's UTC boundaries.
	const {
		startOfDay: startOfTheDay,
		startOfNextDay,
	} = getDayRange(payload.startDateTime);

	const existingScheduleOnThisDate =
		await prisma.schedule.findFirst({
			where: {
				specialistId: specialist.id,
				isDeleted: false,
				startDateTime: {
					gte: startOfTheDay,
					lt: startOfNextDay,
				},
			},
		});

	if (existingScheduleOnThisDate) {
		throw new AppError(
			httpStatus.CONFLICT,
			"You Already Have A Schedule For This Date",
		);
	}

	const durationInMinutes = differenceInMinutes(
		payload.endDateTime,
		payload.startDateTime,
	);

	const MINUTES_ALLOCATED_PER_SLOT = 20;

	const totalSlots = Math.floor(
		durationInMinutes / MINUTES_ALLOCATED_PER_SLOT,
	);

	if (totalSlots < 1) {
		throw new AppError(
			httpStatus.CONFLICT,
			`Schedule Must Be At Least ${MINUTES_ALLOCATED_PER_SLOT} Minutes Long To Fit One Slot`,
		);
	}

	const schedule = await prisma.schedule.create({
		data: {
			startDateTime: payload.startDateTime,
			endDateTime: payload.endDateTime,
			meetingLink: payload.meetingLink,
			totalSlots,
			availableSlots: totalSlots,
			specialistId: specialist.id,
		},
		include: {
			specialist: {
				select: {
					name: true,
					email: true,
					contactNumber: true,
				},
			},
		},
	});

	return schedule;
};

const getMySchedules = async (
	query: IQuery,
	user: RequestUser,
) => {
	const limit = query.limit ? Number(query.limit) : 10;
	const page = query.page ? Number(query.page) : 1;
	const skip = (page - 1) * limit;
	const sortBy = query.sortBy ? query.sortBy : "createdAt";
	const sortOrder = query.sortOrder ? query.sortOrder : "desc";

	const specialist = await prisma.specialist.findUnique({
		where: { userId: user.id },
	});

	if (!specialist) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Specialist Profile Not Found",
		);
	}

	const andConditions: ScheduleWhereInput[] = [
		{
			specialistId: specialist.id,
		},
		{
			isDeleted: false,
		},
	];

	if (query.status) {
		andConditions.push({ status: query.status });
	}

	const schedules = await prisma.schedule.findMany({
		where: {
			AND: andConditions,
		},
		take: limit,
		skip,
		orderBy: {
			[sortBy]: sortOrder,
		},
		include: {
			appointments: {
				include: {
					user: true,
				},
			},
		},
	});

	const total = await prisma.schedule.count({
		where: { AND: andConditions },
	});

	return {
		data: schedules,
		meta: {
			page,
			limit,
			total,
			totalPages: Math.ceil(total / limit),
		},
	};
};

const getAllSchedules = async (query: IQuery) => {
	const limit = query.limit ? Number(query.limit) : 10;
	const page = query.page ? Number(query.page) : 1;
	const skip = (page - 1) * limit;
	const sortBy = query.sortBy ? query.sortBy : "createdAt";
	const sortOrder = query.sortOrder ? query.sortOrder : "desc";

	const andConditions: ScheduleWhereInput[] = [];

	if (query.specialistId) {
		andConditions.push({
			specialistId: query.specialistId,
		});
	}

	if (query.email) {
		andConditions.push({
			specialist: {
				email: query.email,
			},
		});
	}

	if (query.status) {
		andConditions.push({
			status: query.status,
		});
	}

	if (query.searchTerm) {
		andConditions.push({
			specialist: {
				OR: [
					{
						name: {
							contains: query.searchTerm,
							mode: "insensitive",
						},
					},
					{
						email: {
							contains: query.searchTerm,
							mode: "insensitive",
						},
					},
					{
						specialization: {
							contains: query.searchTerm,
							mode: "insensitive",
						},
					},
				],
			},
		});
	}

	const schedules = await prisma.schedule.findMany({
		where: {
			AND: andConditions,
		},
		take: limit,
		skip,
		orderBy: {
			[sortBy]: sortOrder,
		},
		include: {
			appointments: {
				include: {
					user: true,
				},
			},
		},
	});

	const total = await prisma.schedule.count({
		where: { AND: andConditions },
	});

	return {
		data: schedules,
		meta: {
			page,
			limit,
			total,
			totalPages: Math.ceil(total / limit),
		},
	};
};

const getScheduleById = async (scheduleId: string) => {
	const schedule = await prisma.schedule.findUnique({
		where: { id: scheduleId },
		include: {
			specialist: {
				select: {
					id: true,
					name: true,
					email: true,
					specialization: true,
					userId: true,
				},
			},
			appointments: {
				include: {
					user: true,
				},
			},
		},
	});

	if (!schedule || schedule.isDeleted) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Schedule Not Found",
		);
	}

	return schedule;
};

const updateSchedule = async (
	scheduleId: string,
	payload: IUpdateSchedulePayload,
	user: RequestUser,
) => {
	const specialist = await prisma.specialist.findUnique({
		where: { userId: user.id },
	});

	if (!specialist) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Specialist Profile Not Found",
		);
	}

	const schedule = await prisma.schedule.findUnique({
		where: {
			id: scheduleId,
			specialistId: specialist.id,
		},
	});

	if (!schedule || schedule.isDeleted) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Schedule Not Found",
		);
	}

	if (
		schedule.status === ScheduleStatus.PUBLISHED &&
		schedule.totalSlots !== schedule.availableSlots
	) {
		throw new AppError(
			httpStatus.CONFLICT,
			"Schedule Once Published And Appoinemtn Booked Cannot Be Updated",
		);
	}

	// Keep existing values when the user does not provide replacements.
	payload.meetingLink =
		payload.meetingLink || schedule.meetingLink;

	payload.startDateTime =
		payload.startDateTime || schedule.startDateTime;

	payload.endDateTime =
		payload.endDateTime || schedule.endDateTime;

	// Validate according to Bangladesh local date.
	if (
		!isSameBangladeshDay(
			payload.startDateTime,
			payload.endDateTime,
		)
	) {
		throw new AppError(
			httpStatus.CONFLICT,
			"Start Date Time And End Date Time Must Be On The Same Day",
		);
	}

	if (
		payload.startDateTime.getTime() >=
		payload.endDateTime.getTime()
	) {
		throw new AppError(
			httpStatus.CONFLICT,
			"Start Date Time Must Be Before End Date Time",
		);
	}

	// Get Bangladesh local day's UTC boundaries.
	const {
		startOfDay: startOfTheDay,
		startOfNextDay,
	} = getDayRange(payload.startDateTime);

	const existingScheduleOnThisDate =
		await prisma.schedule.findFirst({
			where: {
				specialistId: specialist.id,
				isDeleted: false,
				id: {
					not: scheduleId,
				},
				startDateTime: {
					gte: startOfTheDay,
					lt: startOfNextDay,
				},
			},
		});

	if (existingScheduleOnThisDate) {
		throw new AppError(
			httpStatus.CONFLICT,
			"You Already Have A Schedule For This Date",
		);
	}

	const durationInMinutes = differenceInMinutes(
		payload.endDateTime,
		payload.startDateTime,
	);

	const MINUTES_ALLOCATED_PER_SLOT = 20;

	const totalSlots = Math.floor(
		durationInMinutes / MINUTES_ALLOCATED_PER_SLOT,
	);

	if (totalSlots < 1) {
		throw new AppError(
			httpStatus.CONFLICT,
			`Schedule Must Be At Least ${MINUTES_ALLOCATED_PER_SLOT} Minutes Long To Fit One Slot`,
		);
	}

	const updatedSchedule = await prisma.schedule.update({
		where: {
			id: schedule.id,
		},
		data: {
			startDateTime: payload.startDateTime,
			endDateTime: payload.endDateTime,
			meetingLink: payload.meetingLink,
			totalSlots,
			availableSlots: totalSlots,
			specialistId: specialist.id,
		},
		include: {
			specialist: {
				select: {
					name: true,
					email: true,
					contactNumber: true,
				},
			},
		},
	});

	return updatedSchedule;
};

const publishSchedule = async (
	scheduleId: string,
	user: RequestUser,
) => {
	const specialist = await prisma.specialist.findUnique({
		where: { userId: user.id },
	});

	if (!specialist) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Specialist Profile Not Found",
		);
	}

	const schedule = await prisma.schedule.findUnique({
		where: {
			id: scheduleId,
			specialistId: specialist.id,
		},
	});

	if (!schedule || schedule.isDeleted) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Schedule Not Found",
		);
	}

	if (schedule.status === ScheduleStatus.PUBLISHED) {
		throw new AppError(
			httpStatus.CONFLICT,
			"Schedule Is Already Published",
		);
	}

	const publishedSchedule = await prisma.schedule.update({
		where: {
			id: schedule.id,
		},
		data: {
			status: ScheduleStatus.PUBLISHED,
		},
	});

	return publishedSchedule;
};

const deleteSchedule = async (
	scheduleId: string,
	user: RequestUser,
) => {
	const specialist = await prisma.specialist.findUnique({
		where: { userId: user.id },
	});

	if (!specialist) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Specialist Profile Not Found",
		);
	}

	const schedule = await prisma.schedule.findUnique({
		where: {
			id: scheduleId,
			specialistId: specialist.id,
		},
	});

	if (!schedule || schedule.isDeleted) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Schedule Not Found",
		);
	}

	if (
		schedule.status === ScheduleStatus.PUBLISHED &&
		schedule.totalSlots !== schedule.availableSlots
	) {
		throw new AppError(
			httpStatus.CONFLICT,
			"Schedule Once Published And Appoinement Booked Cannot Be Deleted",
		);
	}

	const deletedSchedule = await prisma.schedule.update({
		where: {
			id: schedule.id,
		},
		data: {
			isDeleted: true,
			deletedAt: new Date(),
		},
	});

	return deletedSchedule;
};

const getTodaysSchedules = async (query: IQuery) => {
	if (!query.specialistId) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Specialist Id Must Be Provided In Query",
		);
	}

	const specialist = await prisma.specialist.findUnique({
		where: {
			id: query.specialistId,
		},
	});

	if (!specialist) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"Specialist Profile Not Found",
		);
	}

	const limit = query.limit ? Number(query.limit) : 10;
	const page = query.page ? Number(query.page) : 1;
	const skip = (page - 1) * limit;
	const sortBy = query.sortBy ? query.sortBy : "createdAt";
	const sortOrder = query.sortOrder ? query.sortOrder : "desc";

	const now = new Date();

	// Today's date is calculated using Bangladesh timezone.
	const {
		startOfDay: startOfToday,
		startOfNextDay: startOfTomorrow,
	} = getDayRange(now);

const andConditions: ScheduleWhereInput[] = [
  {
    specialistId: query.specialistId,
  },
  {
    isDeleted: false,
  },
  {
    status: ScheduleStatus.PUBLISHED,
  },
  {
    startDateTime: {
      gte: startOfToday,
      lt: startOfTomorrow,
    },
  },
  {
    availableSlots: {
      gt: 0,
    },
  },
];

	const schedules = await prisma.schedule.findMany({
		where: {
			AND: andConditions,
		},
		take: limit,
		skip,
		orderBy: {
			[sortBy]: sortOrder,
		},
	});

	const total = await prisma.schedule.count({
		where: {
			AND: andConditions,
		},
	});

	return {
		data: schedules,
		meta: {
			page,
			limit,
			total,
			totalPages: Math.ceil(total / limit),
		},
	};
};

export const ScheduleServices = {
	createSchedule,
	getMySchedules,
	getAllSchedules,
	getScheduleById,
	updateSchedule,
	publishSchedule,
	deleteSchedule,
	getTodaysSchedules,
};
