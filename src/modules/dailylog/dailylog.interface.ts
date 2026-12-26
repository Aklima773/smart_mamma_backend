import { FlowIntensity, Mood, Symptom } from "../../../prisma/src/generated/prisma/enums.js";

export interface CreateDailyLogPayload {
  date: string;
  flow?: FlowIntensity;
  symptoms?: Symptom[];
  mood?: Mood;
  painLevel?: number;
  notes?: string;
}
