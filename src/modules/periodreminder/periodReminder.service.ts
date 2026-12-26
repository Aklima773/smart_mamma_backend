
import httpStatus from "http-status";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { RequestUser } from "../../middlewares/auth.js";
import { PeriodReminderChannel, PeriodReminderType } from "../../../prisma/src/generated/prisma/enums.js";
import { sendPeriodReminderEmail } from "../../lib/periodReminder.email.js";
import { average, calculateCycleLengths, getTodayUTC } from "../periodTracker/periodTracker.utils.js";
import { IReminderContent } from "./periodReminder.interface.js";

// ============================================
// 1. DATE HELPERS
// ============================================

const DAY_IN_MS = 24 * 60 * 60 * 1000;

const addDays = (date: Date, days: number): Date => {
  return new Date(date.getTime() + days * DAY_IN_MS);
};

const getDifferenceInDays = (
  startDate: Date,
  endDate: Date
): number => {
  return Math.floor(
    (endDate.getTime() - startDate.getTime()) / DAY_IN_MS
  );
};

// ============================================
// 2. REMINDER INTERFACE
// ============================================


// ============================================
// 3. GET APPROPRIATE REMINDER
// ============================================

const getReminderForDate = (
  daysLate: number,
  predictedStartDate: Date
): IReminderContent | null => {

  // 60 days after predicted date
  if (daysLate >= 40) {
    return {
      type: PeriodReminderType.LONG_DELAY_CHECK_IN,

      title: "A cycle check-in from SmartMamma",

      message:
        "A new period has not been recorded for a while. You can review your cycle history and update your tracker. If you are concerned about the delay, consider speaking with a healthcare professional.",

      scheduledFor: addDays(predictedStartDate, 60),
    };
  }

  // 14 days after predicted date
  if (daysLate >= 14) {
    return {
      type: PeriodReminderType.TRACKING_CHECK_IN,

      title: "A cycle tracking check-in",

      message:
        "Your period has not been recorded around its estimated date. You can update your tracker if it has started.",

      scheduledFor: addDays(predictedStartDate, 14),
    };
  }

  // 7 days after predicted date
  if (daysLate >= 7) {
    return {
      type: PeriodReminderType.TRACKING_CHECK_IN,

      title: "Did you forget to track your period?",

      message:
        "Your period has not been recorded around its estimated date. If it has started, remember to update your SmartMamma tracker.",

      scheduledFor: addDays(predictedStartDate, 7),
    };
  }

  // 3 days after predicted date
  if (daysLate >= 3) {
    return {
      type: PeriodReminderType.TRACKING_CHECK_IN,

      title: "Did you forget to track your period?",

      message:
        "If your period has started, remember to update your SmartMamma tracker. If it has not started, you can continue tracking your cycle.",

      scheduledFor: addDays(predictedStartDate, 3),
    };
  }

  // On predicted date
  if (daysLate >= 0) {
    return {
      type: PeriodReminderType.PERIOD_DUE,

      title: "A cycle tracking reminder",

      message:
        "Today is your estimated period date. If your period has started, you can record it in your SmartMamma tracker.",

      scheduledFor: predictedStartDate,
    };
  }

  // Two days before predicted date
  if (daysLate >= -2) {
    return {
      type: PeriodReminderType.UPCOMING_PERIOD,

      title: "Your next period is approaching",

      message:
        "Your next period is estimated to be approaching. Remember to update your cycle when it starts.",

      scheduledFor: addDays(predictedStartDate, -2),
    };
  }

  return null;
};

// ============================================
// 4. CREATE IN-APP REMINDER
// ============================================

const createInAppReminder = async (
  trackerId: string,
  reminder: IReminderContent
) => {

  const notification = await prisma.periodReminder.upsert({
    where: {
      trackerId_type_channel_scheduledFor: {
        trackerId,
        type: reminder.type,
        channel: PeriodReminderChannel.IN_APP,
        scheduledFor: reminder.scheduledFor,
      },
    },

    // Do not reset an existing notification or its read status.
    update: {},

    create: {
      trackerId,

      type: reminder.type,

      channel: PeriodReminderChannel.IN_APP,

      scheduledFor: reminder.scheduledFor,

      title: reminder.title,

      message: reminder.message,

      sentAt: new Date(),
    },
  });

  return notification;
};

// ============================================
// 5. CREATE AND SEND EMAIL REMINDER
// ============================================

const createEmailReminder = async (
  trackerId: string,
  email: string,
  reminder: IReminderContent
) => {

  // First create or find the reminder record.
  const notification = await prisma.periodReminder.upsert({
    where: {
      trackerId_type_channel_scheduledFor: {
        trackerId,
        type: reminder.type,
        channel: PeriodReminderChannel.EMAIL,
        scheduledFor: reminder.scheduledFor,
      },
    },

    update: {},

    create: {
      trackerId,

      type: reminder.type,

      channel: PeriodReminderChannel.EMAIL,

      scheduledFor: reminder.scheduledFor,

      title: reminder.title,

      message: reminder.message,
    },
  });

  // If already sent successfully, do not send again.
  if (notification.sentAt) {
    return notification;
  }

  // Send email.
  await sendPeriodReminderEmail({
    email,
    title: reminder.title,
    message: reminder.message,
  });

  // Mark as sent only after successful email delivery.
  const updatedNotification =
    await prisma.periodReminder.update({
      where: {
        id: notification.id,
      },

      data: {
        sentAt: new Date(),
      },
    });

  return updatedNotification;
};

// ============================================
// 6. PROCESS ONE USER'S PERIOD TRACKER
// ============================================

interface ITrackerWithUser {
  id: string;
  userId: string;

  averageCycleLength: number | null;

  reminderEnabled: boolean;

  emailReminderEnabled: boolean;

  user: {
    email: string;
  };
}

const processTrackerReminder = async (
  tracker: ITrackerWithUser,
  today: Date
) => {

  // Check reminder preferences.
  if (
    !tracker.reminderEnabled &&
    !tracker.emailReminderEnabled
  ) {
    return;
  }

  // Get latest actual period.
  const lastCycle = await prisma.periodCycle.findFirst({
    where: {
      trackerId: tracker.id,
    },

    orderBy: {
      startDate: "desc",
    },
  });

  if (!lastCycle) {
    return;
  }

  // Do not send next-period reminders if the previous
  // period has not been completed.
  if (!lastCycle.endDate) {
    return;
  }

  // Get recent cycle history.
  const cycles = await prisma.periodCycle.findMany({
    where: {
      trackerId: tracker.id,
    },

    orderBy: {
      startDate: "desc",
    },

    take: 13,
  });

  // Calculate cycle lengths in chronological order.
  const sortedCycles = [...cycles].sort(
    (a, b) =>
      a.startDate.getTime() - b.startDate.getTime()
  );

  const cycleLengths = calculateCycleLengths(sortedCycles);

  // Calculate average from recent cycles.
  const calculatedAverage = average(
    cycleLengths.slice(-12)
  );

  // Use calculated average first, then saved average,
  // then a fallback estimate.
  const cycleLength =
    calculatedAverage ??
    tracker.averageCycleLength ??
    28;

  // Calculate next predicted period date.
  const predictedStartDate = addDays(
    lastCycle.startDate,
    Math.round(cycleLength)
  );

  // Calculate how many days have passed since
  // the predicted period date.
  const daysLate = getDifferenceInDays(
    predictedStartDate,
    today
  );

  // Decide whether a reminder is needed.
  const reminder = getReminderForDate(
    daysLate,
    predictedStartDate
  );

  if (!reminder) {
    return;
  }

  // Create in-app reminder if enabled.
  if (tracker.reminderEnabled) {
    await createInAppReminder(
      tracker.id,
      reminder
    );
  }

  // Send email if separately enabled.
  if (tracker.emailReminderEnabled) {
    await createEmailReminder(
      tracker.id,
      tracker.user.email,
      reminder
    );
  }
};

// ============================================
// 7. MAIN DAILY REMINDER ENGINE
// ============================================

const runDailyPeriodReminder = async () => {

  const today = getTodayUTC();

  // Find users who have enabled at least one reminder type.
  const trackers = await prisma.periodTracker.findMany({
    where: {
      OR: [
        {
          reminderEnabled: true,
        },
        {
          emailReminderEnabled: true,
        },
      ],
    },

    include: {
      user: {
        select: {
          email: true,
        },
      },
    },
  });

  let successCount = 0;
  let failedCount = 0;

  // Process each tracker independently.
  for (const tracker of trackers) {
    try {
      await processTrackerReminder(
        tracker,
        today
      );

      successCount++;
    } catch (error) {
      failedCount++;

      // One user's failure should not stop
      // reminders for other users.
      console.error(
        `Period reminder failed for tracker ${tracker.id}:`,
        error
      );
    }
  }

  console.log(
    `SmartMamma Period Reminder Job Completed.
    Total: ${trackers.length}
    Successful: ${successCount}
    Failed: ${failedCount}`
  );

  return {
    total: trackers.length,
    successCount,
    failedCount,
  };
};

// ============================================
// 8. GET LOGGED-IN USER'S IN-APP REMINDERS
// ============================================

const getMyReminders = async (
  user: RequestUser
) => {

  const tracker = await prisma.periodTracker.findUnique({
    where: {
      userId: user.id,
    },
  });

  if (!tracker) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Period tracker not found"
    );
  }

  const reminders = await prisma.periodReminder.findMany({
    where: {
      trackerId: tracker.id,

      channel: PeriodReminderChannel.IN_APP,
    },

    orderBy: [
      {
        createdAt: "desc",
      },
    ],
  });

  const unreadCount = reminders.filter(
    (reminder) => reminder.readAt === null
  ).length;

  return {
    totalReminders: reminders.length,
    unreadCount,
    reminders,
  };
};

// ============================================
// 9. MARK REMINDER AS READ
// ============================================

const markReminderAsRead = async (
  reminderId: string,
  user: RequestUser
) => {

  const tracker = await prisma.periodTracker.findUnique({
    where: {
      userId: user.id,
    },
  });

  if (!tracker) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Period tracker not found"
    );
  }

  // Make sure this reminder belongs to the logged-in user.
  const reminder = await prisma.periodReminder.findFirst({
    where: {
      id: reminderId,

      trackerId: tracker.id,

      channel: PeriodReminderChannel.IN_APP,
    },
  });

  if (!reminder) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Reminder not found"
    );
  }

  // Do not overwrite the original read timestamp.
  if (reminder.readAt) {
    return reminder;
  }

  const updatedReminder =
    await prisma.periodReminder.update({
      where: {
        id: reminder.id,
      },

      data: {
        readAt: new Date(),
      },
    });

  return updatedReminder;
};

// ============================================
// 10. EXPORT SERVICE
// ============================================

export const periodReminderService = {
  runDailyPeriodReminder,
  getMyReminders,
  markReminderAsRead,
};
