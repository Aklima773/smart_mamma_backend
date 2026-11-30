export interface CreatePeriodPayload {
  startDate: string;
  endDate?: string;
  notes?: string;
}

export interface UpdatePeriodPayload {
  startDate?: string;
  endDate?: string | null;
  notes?: string;
}

export interface PeriodPrediction {
  averageCycleLength: number;
  averagePeriodLength: number;
  nextPeriodDate: Date;
  estimatedOvulationDate: Date | null;
  fertileWindowStart: Date | null;
  fertileWindowEnd: Date | null;
  cycleDay: number;
  isLate: boolean;
  lateDays: number;
}
