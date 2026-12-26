
import httpStatus from "http-status";
import {
  IGeneratePeriodReportPayload,
} from "./periodReport.interface.js";
import { AppError } from "../../utils/AppError.js";
import { prisma } from "../../lib/prisma.js";
import { cloudinary } from "../../lib/cloudinary.js";
import { transporter } from "../../lib/nodemailer.js";
import { generatePeriodPDF } from "./periodReport.utils.js";



const getReportDateRange = (
  payload: IGeneratePeriodReportPayload
) => {
  const hasMonths = payload.months !== undefined;

  const hasCustomDates =
    payload.startDate !== undefined ||
    payload.endDate !== undefined;

  if (hasMonths && hasCustomDates) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Use months OR custom dates, not both."
    );
  }

  let startDate: Date;
  let endDate: Date;

  if (hasMonths) {
    if (
      !Number.isInteger(payload.months) ||
      payload.months! < 1 ||
      payload.months! > 60
    ) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Months must be between 1 and 60."
      );
    }

    endDate = new Date();

    startDate = new Date(endDate);

    startDate.setUTCMonth(
      startDate.getUTCMonth() - payload.months!
    );
  } else {
    if (!payload.startDate || !payload.endDate) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Both startDate and endDate are required."
      );
    }

    // Accept YYYY-MM-DD date-only input.
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (
      !datePattern.test(payload.startDate) ||
      !datePattern.test(payload.endDate)
    ) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Dates must use YYYY-MM-DD format."
      );
    }

    const parseDate = (value: string): Date => {
      const [year, month, day] = value.split("-").map(Number);

      const date = new Date(
        Date.UTC(year!, month! - 1, day!)
      );

      if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month! - 1 ||
        date.getUTCDate() !== day
      ) {
        throw new AppError(
          httpStatus.BAD_REQUEST,
          "Invalid calendar date."
        );
      }

      return date;
    };

    startDate = parseDate(payload.startDate);
    endDate = parseDate(payload.endDate);

    endDate.setUTCHours(23, 59, 59, 999);
  }

  if (startDate > endDate) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Start date cannot be after end date."
    );
  }

  if (endDate > new Date()) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Report end date cannot be in the future."
    );
  }

  return {
    startDate,
    endDate,
  };
};

const generatePeriodReport = async (
  userId: string,
  payload: IGeneratePeriodReportPayload
) => {
  // 1. Validate date range

  const { startDate, endDate } =
    getReportDateRange(payload);

  // 2. Get authenticated user's tracker

  const tracker = await prisma.periodTracker.findUnique({
    where: {
      userId,
    },
  });

  if (!tracker) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Please create your period tracker first."
    );
  }

  // 3. Get user information

  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    select: {
      name: true,
      email: true,
    },
  });

  if (!user) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "User not found."
    );
  }

  // 4. Get period cycles overlapping selected dates

  const cycles = await prisma.periodCycle.findMany({
    where: {
      trackerId: tracker.id,

      startDate: {
        lte: endDate,
      },

      OR: [
        {
          endDate: {
            gte: startDate,
          },
        },
        {
          endDate: null,
        },
      ],
    },

    orderBy: {
      startDate: "asc",
    },
  });

  // 5. Get daily tracking records

  const dailyLogs = await prisma.periodDailyLog.findMany({
    where: {
      trackerId: tracker.id,

      logDate: {
        gte: startDate,
        lte: endDate,
      },
    },

    orderBy: {
      logDate: "asc",
    },
  });

  // 6. Check tracking history

  if (!cycles.length && !dailyLogs.length) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "No tracking records found for the selected period."
    );
  }

  // 7. Generate PDF Buffer

  const pdfBuffer = await generatePeriodPDF({
    userName: user.name,
    email: user.email,

    startDate,
    endDate,

    tracker: {
      averageCycleLength: tracker.averageCycleLength,
      averagePeriodLength: tracker.averagePeriodLength,
    },

    cycles,
    dailyLogs,
  });

  // 8. Upload PDF to Cloudinary
  // Private delivery: don't expose a permanent public URL.

  const fileName =
    `period-report-${userId}-${Date.now()}`;

  const uploadResult = await new Promise<any>(
    (resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            resource_type: "raw",
            type: "private",
            public_id: fileName,
            format: "pdf",
            folder: "smartmamma/period-reports",
          },
          (error, result) => {
            if (error) {
              return reject(error);
            }

            if (!result) {
              return reject(
                new AppError(
                  httpStatus.INTERNAL_SERVER_ERROR,
                  "Cloudinary PDF upload failed."
                )
              );
            }

            resolve(result);
          }
        )
        .end(pdfBuffer);
    }
  );

  // 9. Generate secure temporary download link

  const expiresAt =
    Math.floor(Date.now() / 1000) +
    7 * 24 * 60 * 60;

  const downloadUrl =
    cloudinary.utils.private_download_url(
      uploadResult.public_id,
      "pdf",
      {
        expires_at: expiresAt,
        attachment: true,
      }
    );

  // 10. Send email with the same PDF attachment

  let emailStatus: "SENT" | "FAILED" = "SENT";

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_SENDER,
      to: user.email,

      subject: "Your SmartMamma Period Tracking Report",

      text: `
Hello ${user.name},

Your period tracking report is ready.

Report period:
${startDate.toDateString()} - ${endDate.toDateString()}

Download your PDF:
${downloadUrl}

The same PDF is also attached to this email.

Thank you for using SmartMamma.
      `,

      attachments: [
        {
          filename: "SmartMamma-Period-Report.pdf",
          content: pdfBuffer,
          contentType: "application/pdf",
        },
      ],
    });
  } catch {
    // Keep the download link available even if email fails.
    emailStatus = "FAILED";
  }

  // 11. Return result

  return {
    message:
      "Period report generated successfully.",

    report: {
      fileName: "SmartMamma-Period-Report.pdf",

      downloadUrl,

      expiresAt: new Date(expiresAt * 1000),

      reportPeriod: {
        startDate,
        endDate,
      },

      totalCycles: cycles.length,

      totalDailyLogs: dailyLogs.length,
    },

    email: {
      sentTo: user.email,
      status: emailStatus,
    },
  };
};

export const periodReportService = {
  generatePeriodReport,
};
