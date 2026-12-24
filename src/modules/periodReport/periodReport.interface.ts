
export interface IGeneratePeriodReportPayload {
  months?: number;
  startDate?: string;
  endDate?: string;
}

export interface IPeriodReportDateRange {
  startDate: Date;
  endDate: Date;
}
export interface IReportCycle {
  startDate: Date;
  endDate: Date | null;
  isUnusual: boolean;
  notes: string | null;
}

export interface IReportDailyLog {
  logDate: Date;
  bleeding: string | null;
  bleedingColor: string | null;
  symptoms: string[];
  moods: string[];
  energyLevel: string | null;
  sleepQuality: string | null;
  notes: string | null;
}

export interface IReportTracker {
  averageCycleLength: number | null;
  averagePeriodLength: number | null;
}

export interface IPeriodPDFData {
  userName: string;
  email: string;
  startDate: Date;
  endDate: Date;
  tracker: IReportTracker;
  cycles: IReportCycle[];
  dailyLogs: IReportDailyLog[];
}