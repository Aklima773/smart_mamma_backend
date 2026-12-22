
export interface ICreatePeriodTrackerPayload {
  startDate: string;
  endDate: string;

  ageAtSetup?: number;

  averageCycleLength?: number;
  averagePeriodLength?: number;

  reminderEnabled?: boolean;
  emailReminderEnabled?: boolean;
}

export interface ICreatePeriodCyclePayload {
  startDate: string;
  endDate?: string;

  isUnusual?: boolean;
  notes?: string;
}

export interface IUpdatePeriodCyclePayload {
  startDate?: string;
  endDate?: string | null;

  isUnusual?: boolean;
  notes?: string;
}

export interface ICreateDailyLogPayload {
  logDate: string;

  bleeding?: string;
  bleedingColor?: string;

  moods?: string[];
  symptoms?: string[];

  energyLevel?: string;
  sleepQuality?: string;

  notes?: string;
}

export interface IUpdatePeriodSettingsPayload {
  ageAtSetup?: number;

  averageCycleLength?: number;
  averagePeriodLength?: number;

  reminderEnabled?: boolean;
  emailReminderEnabled?: boolean;
}
