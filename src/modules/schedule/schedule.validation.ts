import { z } from "zod";

// Accept Bangladesh time (+06:00) or UTC (Z).
// Reject datetime strings without an explicit timezone.
const BangladeshDateTimeSchema = z
  .iso
  .datetime({ offset: true })
  .refine(
    (value) => /(?:\+06:00|Z)$/.test(value),
    {
      message: "Date time must use Bangladesh timezone (+06:00) or UTC (Z)",
    }
  )
  .transform((value) => new Date(value));

export const CreateScheduleValidationZodSchema = z.object({
  startDateTime: BangladeshDateTimeSchema,
  endDateTime: BangladeshDateTimeSchema,
  meetingLink: z.url("Invalid Meeting Link").trim(),
});

export const UpdateScheduleValidationZodSchema = z.object({
  startDateTime: BangladeshDateTimeSchema.optional(),
  endDateTime: BangladeshDateTimeSchema.optional(),
  meetingLink: z.url("Invalid Meeting Link").trim().optional(),
});