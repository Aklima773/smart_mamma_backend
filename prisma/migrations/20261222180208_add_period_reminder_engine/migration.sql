-- CreateEnum
CREATE TYPE "PeriodReminderType" AS ENUM ('UPCOMING_PERIOD', 'PERIOD_DUE', 'TRACKING_CHECK_IN', 'LONG_DELAY_CHECK_IN');

-- CreateEnum
CREATE TYPE "PeriodReminderChannel" AS ENUM ('IN_APP', 'EMAIL');

-- CreateTable
CREATE TABLE "period_reminders" (
    "id" TEXT NOT NULL,
    "trackerId" TEXT NOT NULL,
    "type" "PeriodReminderType" NOT NULL,
    "channel" "PeriodReminderChannel" NOT NULL,
    "scheduledFor" DATE NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "period_reminders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "period_reminders_trackerId_createdAt_idx" ON "period_reminders"("trackerId", "createdAt");

-- CreateIndex
CREATE INDEX "period_reminders_trackerId_readAt_idx" ON "period_reminders"("trackerId", "readAt");

-- CreateIndex
CREATE UNIQUE INDEX "period_reminders_trackerId_type_channel_scheduledFor_key" ON "period_reminders"("trackerId", "type", "channel", "scheduledFor");

-- AddForeignKey
ALTER TABLE "period_reminders" ADD CONSTRAINT "period_reminders_trackerId_fkey" FOREIGN KEY ("trackerId") REFERENCES "period_trackers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
