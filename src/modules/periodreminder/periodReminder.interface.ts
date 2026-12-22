import { PeriodReminderType } from "../../../prisma/src/generated/prisma/enums";

export interface IReminderContent {
  type: PeriodReminderType;
  title: string;
  message: string;
  scheduledFor: Date;
}
