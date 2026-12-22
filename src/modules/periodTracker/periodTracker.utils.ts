
export const DAY_IN_MS = 24 * 60 * 60 * 1000;

export const toDateOnly = (value: Date | string): Date => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid date");
  }

  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate()
    )
  );
};

export const addDays = (date: Date, days: number): Date => {
  return new Date(date.getTime() + days * DAY_IN_MS);
};

export const differenceInDays = (
  start: Date,
  end: Date
): number => {
  return Math.round(
    (toDateOnly(end).getTime() - toDateOnly(start).getTime()) /
      DAY_IN_MS
  );
};

export const average = (numbers: number[]): number | null => {
  if (!numbers.length) return null;

  return Math.round(
    numbers.reduce((total, number) => total + number, 0) /
      numbers.length
  );
};

export const calculateCycleLengths = (
  cycles: { startDate: Date }[]
): number[] => {
  const sortedCycles = [...cycles].sort(
    (a, b) => a.startDate.getTime() - b.startDate.getTime()
  );

  const lengths: number[] = [];

 for (let i = 1; i < sortedCycles.length; i++) {
    const previousCycle = sortedCycles[i - 1];
    const currentCycle = sortedCycles[i];

    if (!previousCycle || !currentCycle) continue;

    const length = differenceInDays(
      previousCycle.startDate,
      currentCycle.startDate
    );

 

    if (length > 0) {
      lengths.push(length);
    }
  }

  return lengths;
};

export const calculatePeriodDuration = (
  startDate: Date,
  endDate: Date
): number => {
  return differenceInDays(startDate, endDate) + 1;
};

export const generateFuturePredictions = (
  lastStartDate: Date,
  averageCycleLength: number,
  averagePeriodLength: number,
  months: number = 5
) => {
  const predictions = [];

  for (let i = 1; i <= months; i++) {
    const startDate = addDays(
      lastStartDate,
      averageCycleLength * i
    );

    const endDate = addDays(
      startDate,
      averagePeriodLength - 1
    );

    const ovulationDate = addDays(startDate, -14);

    predictions.push({
      cycleNumber: i,
      startDate,
      endDate,
      ovulation: {
        date: ovulationDate,
        status: "ESTIMATED"
      },
      fertileWindow: {
        startDate: addDays(ovulationDate, -5),
        endDate: addDays(ovulationDate, 1)
      },
      status: "PREDICTED"
    });
  }

  return predictions;
};

export const getPredictionConfidence = (
  recordedCycleCount: number
): string => {
  if (recordedCycleCount < 3) return "LOW";
  if (recordedCycleCount < 6) return "MODERATE";
  return "HIGH";
};

export const getTodayUTC = (): Date => {
  const now = new Date();

  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate()
    )
  );
};
