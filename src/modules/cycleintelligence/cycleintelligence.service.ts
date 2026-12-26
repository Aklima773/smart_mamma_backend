
import { prisma } from "../../lib/prisma.js";
import { RequestUser } from "../../middlewares/auth.js";
import { AppError } from "../../utils/AppError.js";
import httpStatus from "http-status";
import { average, calculateCycleLengths, calculatePeriodDuration, generateFuturePredictions, getPredictionConfidence, getTodayUTC } from "../periodTracker/periodTracker.utils.js";


const DAY_IN_MS = 24 * 60 * 60 * 1000;

const addDays = (date: Date, days: number): Date => {
  return new Date(date.getTime() + days * DAY_IN_MS);
};

const differenceInDays = (start: Date, end: Date): number => {
  return Math.floor(
    (end.getTime() - start.getTime()) / DAY_IN_MS
  );
};

const getTopValues = (
  values: string[],
  limit = 5
) => {
  const counts: Record<string, number> = {};

  for (const value of values) {
    counts[value] = (counts[value] || 0) + 1;
  }

  return Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
};

const getCurrentPhase = (
  cycleDay: number,
  averageCycleLength: number,
  averagePeriodLength: number,
  cycleStartDate: Date
) => {

    const ovulationDay = Math.max(
  averagePeriodLength + 1,
  averageCycleLength - 14
);
 
 const fertileStartDay = Math.max(1, ovulationDay - 5);
const fertileEndDay = ovulationDay + 1;

  let phase = "LUTEAL";
  let description = "Estimated luteal phase";

  if (cycleDay <= averagePeriodLength) {
    phase = "MENSTRUAL";
    description = "Estimated menstrual phase";
  } else if (
    cycleDay >= fertileStartDay &&
    cycleDay <= fertileEndDay
  ) {
    phase =
      Math.abs(cycleDay - ovulationDay) <= 1
        ? "OVULATION_ESTIMATE"
        : "FERTILE_WINDOW_ESTIMATE";

    description =
      "Estimated fertile window. This is not confirmation of ovulation.";
  } else if (cycleDay < fertileStartDay) {
    phase = "FOLLICULAR";
    description = "Estimated follicular phase";
  }

  if (cycleDay > averageCycleLength) {
    phase = "LATE_OR_UNCONFIRMED";
    description =
      "Your period has not been recorded around its estimated date.";
  }

  const phaseStartDay =
    phase === "MENSTRUAL"
      ? 1
      : phase === "FOLLICULAR"
        ? averagePeriodLength + 1
        : phase === "FERTILE_WINDOW_ESTIMATE"
          ? fertileStartDay
          : phase === "OVULATION_ESTIMATE"
            ? Math.max(fertileStartDay, ovulationDay - 1)
            : phase === "LUTEAL"
              ? fertileEndDay + 1
              : cycleDay;

  const phaseEndDay =
    phase === "MENSTRUAL"
      ? averagePeriodLength
      : phase === "FOLLICULAR"
        ? fertileStartDay - 1
        : phase === "FERTILE_WINDOW_ESTIMATE"
          ? ovulationDay - 2
          : phase === "OVULATION_ESTIMATE"
            ? ovulationDay + 1
            : phase === "LUTEAL"
              ? averageCycleLength
              : cycleDay;

  return {
    phase,
    description,
    cycleDay,
    estimatedStartDate: addDays(
      cycleStartDate,
      Math.max(0, phaseStartDay - 1)
    ),
    estimatedEndDate: addDays(
      cycleStartDate,
      Math.max(0, phaseEndDay - 1)
    ),
    estimatedOvulationDate: addDays(
      cycleStartDate,
      Math.max(0, ovulationDay - 1)
    ),
    estimatedFertileWindow: {
      startDate: addDays(
        cycleStartDate,
        Math.max(0, fertileStartDay - 1)
      ),
      endDate: addDays(
        cycleStartDate,
        Math.max(0, fertileEndDay - 1)
      ),
    },
  };
};

const getCycleIntelligence = async (user: RequestUser) => {
  // 1. Find user's tracker
  const tracker = await prisma.periodTracker.findUnique({
    where: {
      userId: user.id,
    },
  });

  if (!tracker) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Please create your period tracker first"
    );
  }

  // 2. Get recent cycle records
  const cycles = await prisma.periodCycle.findMany({
    where: {
      trackerId: tracker.id,
    },
    orderBy: {
      startDate: "desc",
    },
    take: 13,
  });

  if (!cycles.length) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "No period records found"
    );
  }

  const sortedCycles = [...cycles].sort(
    (a, b) =>
      a.startDate.getTime() - b.startDate.getTime()
  );

  // 3. Calculate cycle statistics
  const cycleLengths = calculateCycleLengths(sortedCycles);

  const calculatedCycleAverage = average(
    cycleLengths.slice(-12)
  );

  const completedCycles = sortedCycles.filter(
    (cycle) => cycle.endDate !== null
  );

  const periodDurations = completedCycles.map(
    (cycle) =>
      calculatePeriodDuration(
        cycle.startDate,
        cycle.endDate!
      )
  );

  const calculatedPeriodAverage = average(
    periodDurations.slice(-12)
  );

  const averageCycleLength =
    calculatedCycleAverage ??
    tracker.averageCycleLength ??
    28;

  const averagePeriodLength =
    calculatedPeriodAverage ??
    tracker.averagePeriodLength ??
    5;

  // 4. Latest actual period
  const lastCycle =
    sortedCycles[sortedCycles.length - 1];

  if (!lastCycle) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "No period records found"
    );
  }

  // 5. Generate future predictions
  const predictions = generateFuturePredictions(
    lastCycle.startDate,
    averageCycleLength,
    averagePeriodLength,
    5
  );

  const nextPeriod = predictions[0];

  if (!nextPeriod) {
    throw new AppError(
      httpStatus.INTERNAL_SERVER_ERROR,
      "Unable to generate period predictions"
    );
  }

  // 6. Calculate current cycle day
  const today = getTodayUTC();

  const cycleDay =
    differenceInDays(lastCycle.startDate, today) + 1;

  // 7. Estimate current phase
  const currentPhase =
    cycleDay > 0
      ? getCurrentPhase(
          cycleDay,
          averageCycleLength,
          averagePeriodLength,
          lastCycle.startDate
        )
      : null;

  // 8. Calculate days overdue
  const missedDays =
    today > nextPeriod.startDate
      ? differenceInDays(nextPeriod.startDate, today)
      : 0;

  // 9. Get recent daily logs (last 90 days)
  const ninetyDaysAgo = addDays(today, -89);

  const dailyLogs = await prisma.periodDailyLog.findMany({
    where: {
      trackerId: tracker.id,
      logDate: {
        gte: ninetyDaysAgo,
        lte: today,
      },
    },
    orderBy: {
      logDate: "desc",
    },
  });

  // 10. Analyse recorded symptoms and moods
  const allSymptoms = dailyLogs.flatMap(
    (log) => log.symptoms || []
  );

  const allMoods = dailyLogs.flatMap(
    (log) => log.moods || []
  );

  const topSymptoms = getTopValues(allSymptoms);
  const topMoods = getTopValues(allMoods);

  // 11. Cycle length variation
  const shortestCycle =
    cycleLengths.length > 0
      ? Math.min(...cycleLengths)
      : null;

  const longestCycle =
    cycleLengths.length > 0
      ? Math.max(...cycleLengths)
      : null;

  const cycleVariation =
    shortestCycle !== null && longestCycle !== null
      ? longestCycle - shortestCycle
      : null;

  // 12. Return complete intelligence
  return {
    overview: {
      averageCycleLength,
      averagePeriodLength,
      totalRecordedCycles: sortedCycles.length,
      cycleDay: cycleDay > 0 ? cycleDay : null,
      missedDays,
      predictionConfidence: getPredictionConfidence(
        cycleLengths.length
      ),
    },

    currentPhase,

    lastActualPeriod: {
      startDate: lastCycle.startDate,
      endDate: lastCycle.endDate,
      status: "ACTUAL",
    },

    nextPeriod: {
      startDate: nextPeriod.startDate,
      endDate: nextPeriod.endDate,
      status: "PREDICTED",
    },

    futurePredictions: predictions,

    cycleStatistics: {
      shortestCycle,
      longestCycle,
      cycleVariation,
      recordedCycleLengths: cycleLengths,
    },

    symptomIntelligence: {
      analysedDays: dailyLogs.length,
      mostRecordedSymptoms: topSymptoms,
      mostRecordedMoods: topMoods,
    },

    disclaimer:
      "Cycle phases, period dates, and ovulation dates are estimates based on recorded information. They are not medical diagnoses or confirmation of ovulation or pregnancy.",
  };
};

export const cycleIntelligenceService = {
  getCycleIntelligence,
};
