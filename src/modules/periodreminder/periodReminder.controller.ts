
import { Request, Response } from "express";
import httpStatus from "http-status";

import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { AppError } from "../../utils/AppError.js";
import { RequestUser } from "../../middlewares/auth.js";

import { periodReminderService } from "./periodReminder.service.js";

// Get logged-in user's reminders
const getMyReminders = catchAsync(
  async (req: Request, res: Response) => {
    const user = req.user as RequestUser;

    const result =
      await periodReminderService.getMyReminders(user);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Reminders retrieved successfully",
      data: result,
    });
  }
);

// Mark a reminder as read
const markReminderAsRead = catchAsync(
  async (req: Request, res: Response) => {
    const reminderId = req.params.reminderId;

    if (typeof reminderId !== "string" || !reminderId.trim()) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Invalid reminder ID"
      );
    }

    const user = req.user as RequestUser;

    const result =
      await periodReminderService.markReminderAsRead(
        reminderId,
        user
      );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Reminder marked as read successfully",
      data: result,
    });
  }
);

export const periodReminderController = {
  getMyReminders,
  markReminderAsRead,
};
