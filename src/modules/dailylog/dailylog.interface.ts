import { FlowIntensity, Mood, Symptom } from "../../../prisma/src/generated/prisma/enums";

export interface CreateDailyLogPayload {
  date: string;
  flow?: FlowIntensity;
  symptoms?: Symptom[];
  mood?: Mood;
  painLevel?: number;
  notes?: string;
}
