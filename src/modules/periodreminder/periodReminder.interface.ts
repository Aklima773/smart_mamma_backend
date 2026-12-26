import { PeriodReminderType } from "../../../prisma/src/generated/prisma/enums.js";

export interface IReminderContent {
  type: PeriodReminderType;
  title: string;
  message: string;
  scheduledFor: Date;
}
