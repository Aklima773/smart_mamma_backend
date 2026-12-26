
import httpStatus from "http-status";
import {
 average,
  calculateCycleLengths,
  calculatePeriodDuration,
  differenceInDays,
  generateFuturePredictions,
  getPredictionConfidence,
  getTodayUTC,
  toDateOnly
} from "./periodTracker.utils.js";

import {
  ICreateDailyLogPayload,
  ICreatePeriodCyclePayload,
  ICreatePeriodTrackerPayload,
  IUpdatePeriodCyclePayload,
  IUpdatePeriodSettingsPayload
} from "./periodTracker.interface.js";
import { AppError } from "../../utils/AppError.js";
import { prisma } from "../../lib/prisma.js";
import { RequestUser } from "../../middlewares/auth.js";


const validatePeriodDates = (
  startDate: Date,
  endDate?: Date | null
) => {
  if (endDate && endDate < startDate) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Period end date cannot be before start date"
    );
  }

  if (endDate) {
    const duration = differenceInDays(startDate, endDate) + 1;

    if (duration > 11) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Please verify your period dates"
      );
    }
  }

  if (startDate > getTodayUTC()) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Period start date cannot be in the future"
    );
  }
};

const validateCycleSettings = (
  cycleLength?: number,
  periodLength?: number
) => {
  if (
    cycleLength !== undefined &&
    (!Number.isInteger(cycleLength) ||
      cycleLength < 15 ||
      cycleLength > 90)
  ) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Cycle length must be between 15 and 90 days"
    );
  }

  if (
    periodLength !== undefined &&
    (!Number.isInteger(periodLength) ||
      periodLength < 1 ||
      periodLength > 20)
  ) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Period length must be between 1 and 20 days"
    );
  }
};

// Reusable tracker lookup
const getTrackerByUserId = async (userId: string) => {
  const tracker = await prisma.periodTracker.findUnique({
    where: { userId }
  });

  if (!tracker) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Period tracker not found. Please set up your period tracker first."
    );
  }

  return tracker;
};

// 1. CREATE PERIOD TRACKER
const createPeriodTracker = async (
  payload: ICreatePeriodTrackerPayload,
  user: RequestUser
) => {
  const existingTracker = await prisma.periodTracker.findUnique({
    where: { userId: user.id }
  });

  if (existingTracker) {
    throw new AppError(
      httpStatus.CONFLICT,
      "You have already created your period tracker"
    );
  }

  const startDate = toDateOnly(payload.startDate);
  const endDate = toDateOnly(payload.endDate);

  validatePeriodDates(startDate, endDate);

  validateCycleSettings(
    payload.averageCycleLength,
    payload.averagePeriodLength
  );

  if (
    payload.ageAtSetup !== undefined &&
    (!Number.isInteger(payload.ageAtSetup) ||
      payload.ageAtSetup < 10 ||
      payload.ageAtSetup > 100)
  ) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Please provide a valid age"
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    const tracker = await tx.periodTracker.create({
      data: {
        userId: user.id,

        ageAtSetup: payload.ageAtSetup,

        averageCycleLength:
          payload.averageCycleLength ?? null,

        averagePeriodLength:
          payload.averagePeriodLength ?? null,

        reminderEnabled: payload.reminderEnabled ?? false,

        emailReminderEnabled:
          payload.emailReminderEnabled ?? false,

        trackingConsentAt: new Date(),

        cycles: {
          create: {
            startDate,
            endDate,
            isUnusual: false
          }
        }
      },
      include: {
        cycles: true
      }
    });

    return tracker;
  });

  return result;
};

// 2. GET MY TRACKER
const getMyPeriodTracker = async (user: RequestUser) => {
  const tracker = await prisma.periodTracker.findUnique({
    where: { userId: user.id },
    include: {
      cycles: {
        orderBy: { startDate: "desc" }
      }
    }
  });

  if (!tracker) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Period tracker not found"
    );
  }

  return tracker;
};

// 3. GET CYCLE HISTORY
const getPeriodHistory = async (user: RequestUser) => {
  const tracker = await getTrackerByUserId(user.id);

  const cycles = await prisma.periodCycle.findMany({
    where: {
      trackerId: tracker.id
    },
    orderBy: {
      startDate: "desc"
    }
  });

  return cycles;
};

// 4. ADD NEW PERIOD CYCLE
const createPeriodCycle = async (
  payload: ICreatePeriodCyclePayload,
  user: RequestUser
) => {
  const tracker = await getTrackerByUserId(user.id);

  const startDate = toDateOnly(payload.startDate);

  const endDate = payload.endDate
    ? toDateOnly(payload.endDate)
    : null;

  validatePeriodDates(startDate, endDate);

  const lastCycle = await prisma.periodCycle.findFirst({
    where: {
      trackerId: tracker.id
    },
    orderBy: {
      startDate: "desc"
    }
  });

  if (lastCycle) {
    if (startDate <= lastCycle.startDate) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "New period must start after the previous period"
      );
    }

    if (!lastCycle.endDate) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Please complete the previous period before recording another one"
      );
    }

    if (startDate <= lastCycle.endDate) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "New period overlaps with the previous period"
      );
    }
  }

  const cycle = await prisma.periodCycle.create({
    data: {
      trackerId: tracker.id,
      startDate,
      endDate,
      isUnusual: payload.isUnusual ?? false,
      notes: payload.notes
    }
  });

  // Recalculate averages after recording the actual cycle.
  await recalculateTrackerStatistics(tracker.id);

  return cycle;
};

// 5. UPDATE EXISTING CYCLE
const updatePeriodCycle = async (
  cycleId: string,
  payload: IUpdatePeriodCyclePayload,
  user: RequestUser
) => {
  const tracker = await getTrackerByUserId(user.id);

   if (!tracker) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Log In First"
    );
  }

  const existingCycle = await prisma.periodCycle.findFirst({
    where: {
      id: cycleId,
      trackerId: tracker.id
    }
  });

  if (!existingCycle) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Period cycle not found"
    );
  }

  const startDate = payload.startDate
    ? toDateOnly(payload.startDate)
    : existingCycle.startDate;

  const endDate =
    payload.endDate === null
      ? null
      : payload.endDate
        ? toDateOnly(payload.endDate)
        : existingCycle.endDate;

  validatePeriodDates(startDate, endDate);

  // Check against other cycles to prevent overlapping records.
  const otherCycles = await prisma.periodCycle.findMany({
    where: {
      trackerId: tracker.id,
      id: { not: cycleId }
    }
  });

  for (const cycle of otherCycles) {
    const currentEnd = endDate ?? startDate;
    const otherEnd = cycle.endDate ?? cycle.startDate;

    if (
      startDate <= otherEnd &&
      currentEnd >= cycle.startDate
    ) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "This period overlaps with another recorded period"
      );
    }
  }

  const updatedCycle = await prisma.periodCycle.update({
    where: { id: cycleId },
    data: {
      startDate,
      endDate,
      ...(payload.isUnusual !== undefined && {
        isUnusual: payload.isUnusual
      }),
      ...(payload.notes !== undefined && {
        notes: payload.notes
      })
    }
  });

  await recalculateTrackerStatistics(tracker.id);

  return updatedCycle;
};

// 6. RECALCULATE STATISTICS
const recalculateTrackerStatistics = async (
  trackerId: string
) => {
  const tracker = await prisma.periodTracker.findUnique({
    where: { id: trackerId }
  });

  if (!tracker) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Period tracker not found"
    );
  }

  const cycles = await prisma.periodCycle.findMany({
    where: { trackerId },
    orderBy: { startDate: "desc" },
    take: 13
  });

  const sortedCycles = [...cycles].sort(
    (a, b) => a.startDate.getTime() - b.startDate.getTime()
  );

  const cycleLengths = calculateCycleLengths(sortedCycles);

  // Use the latest 12 intervals.
  const recentCycleLengths = cycleLengths.slice(-12);

  const calculatedCycleAverage = average(recentCycleLengths);

  const completedCycles = cycles.filter(
    (cycle) => cycle.endDate !== null
  );

  const periodDurations = completedCycles
    .map((cycle) =>
      calculatePeriodDuration(
        cycle.startDate,
        cycle.endDate!
      )
    )
    .slice(0, 12);

  const calculatedPeriodAverage = average(periodDurations);

  await prisma.periodTracker.update({
    where: { id: trackerId },
    data: {
      averageCycleLength:
        calculatedCycleAverage ??
        tracker.averageCycleLength,

      averagePeriodLength:
        calculatedPeriodAverage ??
        tracker.averagePeriodLength
    }
  });

  return {
    averageCycleLength:
      calculatedCycleAverage ??
      tracker.averageCycleLength,

    averagePeriodLength:
      calculatedPeriodAverage ??
      tracker.averagePeriodLength
  };
};

// 7. GET CALENDAR AND FIVE-MONTH PREDICTIONS
const getCycleCalendar = async (user: RequestUser) => {
  const tracker = await getTrackerByUserId(user.id);

  const cycles = await prisma.periodCycle.findMany({
    where: {
      trackerId: tracker.id
    },
    orderBy: {
      startDate: "desc"
    },
    take: 13
  });

  if (!cycles.length) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "No period records found"
    );
  }

  const sortedCycles = [...cycles].sort(
    (a, b) => a.startDate.getTime() - b.startDate.getTime()
  );

  const cycleLengths = calculateCycleLengths(sortedCycles);

  const calculatedCycleAverage = average(
    cycleLengths.slice(-12)
  );

  const completedCycles = sortedCycles.filter(
    (cycle) => cycle.endDate !== null
  );

  const periodDurations = completedCycles
    .map((cycle) =>
      calculatePeriodDuration(
        cycle.startDate,
        cycle.endDate!
      )
    )
    .slice(-12);

  const calculatedPeriodAverage = average(periodDurations);

  const averageCycleLength =
    calculatedCycleAverage ??
    tracker.averageCycleLength ??
    28;

  const averagePeriodLength =
    calculatedPeriodAverage ??
    tracker.averagePeriodLength ??
    5;

  const lastCycle = sortedCycles[sortedCycles.length - 1];
if (!lastCycle) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "No period records found"
    );
  }
  const predictions = generateFuturePredictions(
    lastCycle.startDate,
    averageCycleLength,
    averagePeriodLength,
    5
  );

  const today = getTodayUTC();

  const nextPeriod = predictions[0];
if (!nextPeriod) {
    throw new AppError(
      httpStatus.INTERNAL_SERVER_ERROR,
      "Failed to generate cycle predictions"
    );
  }
  const missedDays =
    today > nextPeriod.startDate
      ? differenceInDays(nextPeriod.startDate, today)
      : 0;

  return {
    averageCycleLength,
    averagePeriodLength,

    recordedCycles: sortedCycles.length,

    predictionConfidence: getPredictionConfidence(
      cycleLengths.length
    ),

    lastActualPeriod: {
      startDate: lastCycle.startDate,
      endDate: lastCycle.endDate,
      status: "ACTUAL"
    },

    nextPeriod: {
      startDate: nextPeriod.startDate,
      endDate: nextPeriod.endDate,
      status: "PREDICTED"
    },

    ovulation: nextPeriod.ovulation,

    fertileWindow: nextPeriod.fertileWindow,

    missedDays,

    futurePredictions: predictions,

    disclaimer:
      "All future period and ovulation dates are estimates, not medical confirmation."
  };
};

// 8. CREATE DAILY TRACKING LOG
const createDailyLog = async (
  payload: ICreateDailyLogPayload,
  user: RequestUser
) => {
  const tracker = await getTrackerByUserId(user.id);

  const logDate = toDateOnly(payload.logDate);

  if (logDate > getTodayUTC()) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "You cannot create a daily log for a future date"
    );
  }

  const allowedBleeding = [
    "NONE",
    "SPOTTING",
    "LIGHT",
    "MEDIUM",
    "HEAVY"
  ];

  const allowedColors = [
    "BRIGHT_RED",
    "DARK_RED",
    "BROWN",
    "PINK",
    "OTHER"
  ];

  if (
    payload.bleeding &&
    !allowedBleeding.includes(payload.bleeding)
  ) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Invalid bleeding option"
    );
  }

  if (
    payload.bleedingColor &&
    !allowedColors.includes(payload.bleedingColor)
  ) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Invalid bleeding color"
    );
  }

  const result = await prisma.periodDailyLog.upsert({
    where: {
      trackerId_logDate: {
        trackerId: tracker.id,
        logDate
      }
    },

    update: {
      bleeding: payload.bleeding as any,
      bleedingColor: payload.bleedingColor as any,
      moods: payload.moods ?? [],
      symptoms: payload.symptoms ?? [],
      energyLevel: payload.energyLevel,
      sleepQuality: payload.sleepQuality,
      notes: payload.notes
    },

    create: {
      trackerId: tracker.id,
      logDate,

      bleeding: payload.bleeding as any,
      bleedingColor: payload.bleedingColor as any,

      moods: payload.moods ?? [],
      symptoms: payload.symptoms ?? [],

      energyLevel: payload.energyLevel,
      sleepQuality: payload.sleepQuality,

      notes: payload.notes
    }
  });

  return result;
};

// 9. GET DAILY LOGS
const getDailyLogs = async (
  user: RequestUser,
  date?: string
) => {
  const tracker = await getTrackerByUserId(user.id);

  if (date) {
    const logDate = toDateOnly(date);

    return prisma.periodDailyLog.findUnique({
      where: {
        trackerId_logDate: {
          trackerId: tracker.id,
          logDate
        }
      }
    });
  }

  return prisma.periodDailyLog.findMany({
    where: {
      trackerId: tracker.id
    },
    orderBy: {
      logDate: "desc"
    }
  });
};

// 10. UPDATE TRACKING SETTINGS
const updateTrackingSettings = async (
  payload: IUpdatePeriodSettingsPayload,
  user: RequestUser
) => {
  const tracker = await getTrackerByUserId(user.id);

  validateCycleSettings(
    payload.averageCycleLength,
    payload.averagePeriodLength
  );

  if (
    payload.ageAtSetup !== undefined &&
    (!Number.isInteger(payload.ageAtSetup) ||
      payload.ageAtSetup < 10 ||
      payload.ageAtSetup > 100)
  ) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Invalid age"
    );
  }

  return prisma.periodTracker.update({
    where: {
      id: tracker.id
    },
    data: {
      ...(payload.ageAtSetup !== undefined && {
        ageAtSetup: payload.ageAtSetup
      }),

      ...(payload.averageCycleLength !== undefined && {
        averageCycleLength: payload.averageCycleLength
      }),

      ...(payload.averagePeriodLength !== undefined && {
        averagePeriodLength: payload.averagePeriodLength
      }),

      ...(payload.reminderEnabled !== undefined && {
        reminderEnabled: payload.reminderEnabled
      }),

      ...(payload.emailReminderEnabled !== undefined && {
        emailReminderEnabled: payload.emailReminderEnabled
      })
    }
  });
};

// 11. CYCLE INSIGHTS
const getCycleInsights = async (user: RequestUser) => {
  const tracker = await getTrackerByUserId(user.id);

  const cycles = await prisma.periodCycle.findMany({
    where: {
      trackerId: tracker.id
    },
    orderBy: {
      startDate: "desc"
    },
    take: 13
  });

  const lengths = calculateCycleLengths(
    [...cycles].sort(
      (a, b) => a.startDate.getTime() - b.startDate.getTime()
    )
  );

  const completedCycles = cycles.filter(
    (cycle) => cycle.endDate !== null
  );

  const durations = completedCycles.map((cycle) =>
    calculatePeriodDuration(
      cycle.startDate,
      cycle.endDate!
    )
  );

  return {
    totalRecordedCycles: cycles.length,

    averageCycleLength: average(lengths),

    shortestCycle: lengths.length
      ? Math.min(...lengths)
      : null,

    longestCycle: lengths.length
      ? Math.max(...lengths)
      : null,

    averagePeriodLength: average(durations),

    unusualCycles: cycles.filter(
      (cycle) => cycle.isUnusual
    ).length,

    predictionConfidence: getPredictionConfidence(
      lengths.length
    )
  };
};

export const periodTrackerService = {
  createPeriodTracker,
  getMyPeriodTracker,
  getPeriodHistory,
  createPeriodCycle,
  updatePeriodCycle,
  getCycleCalendar,
  createDailyLog,
  getDailyLogs,
  updateTrackingSettings,
  getCycleInsights,
  recalculateTrackerStatistics
};
