
import { Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { periodTrackerService } from "./periodTracker.service.js";
import {
  ICreateDailyLogPayload,
  ICreatePeriodCyclePayload,
  ICreatePeriodTrackerPayload,
  IUpdatePeriodCyclePayload,
  IUpdatePeriodSettingsPayload
} from "./periodTracker.interface.js";
import { AppError } from "../../utils/AppError.js";

// 1. CREATE TRACKER
const createPeriodTracker = catchAsync(
  async (req: Request, res: Response) => {
    const payload: ICreatePeriodTrackerPayload = req.body;

    const user = req.user!;

    const result =
      await periodTrackerService.createPeriodTracker(
        payload,
        user
      );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Period tracker created successfully",
      data: result
    });
  }
);

// 2. GET MY TRACKER
const getMyPeriodTracker = catchAsync(
  async (req: Request, res: Response) => {
    const result =
      await periodTrackerService.getMyPeriodTracker(
        req.user!
      );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Period tracker retrieved successfully",
      data: result
    });
  }
);

// 3. GET PERIOD HISTORY
const getPeriodHistory = catchAsync(
  async (req: Request, res: Response) => {
    const result =
      await periodTrackerService.getPeriodHistory(
        req.user!
      );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Period history retrieved successfully",
      data: result
    });
  }
);

// 4. CREATE NEW PERIOD CYCLE
const createPeriodCycle = catchAsync(
  async (req: Request, res: Response) => {
    const payload: ICreatePeriodCyclePayload = req.body;

    const result =
      await periodTrackerService.createPeriodCycle(
        payload,
        req.user!
      );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Period cycle recorded successfully",
      data: result
    });
  }
);

// 5. UPDATE PERIOD CYCLE
const updatePeriodCycle = catchAsync(
  async (req: Request, res: Response) => {
    const cycleId = req.params.cycleId;

    if (typeof cycleId !== "string") {
      throw new Error("Invalid cycle ID");
    }

    const payload: IUpdatePeriodCyclePayload = req.body;

    const result =
      await periodTrackerService.updatePeriodCycle(
        cycleId,
        payload,
        req.user!
      );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Period cycle updated successfully",
      data: result
    });
  }
);

// 6. GET CALENDAR
const getCycleCalendar = catchAsync(
  async (req: Request, res: Response) => {
    const result =
      await periodTrackerService.getCycleCalendar(
        req.user!
      );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Period calendar retrieved successfully",
      data: result
    });
  }
);

// 7. CREATE DAILY LOG
const createDailyLog = catchAsync(
  async (req: Request, res: Response) => {
    const payload: ICreateDailyLogPayload = req.body;

    const result =
      await periodTrackerService.createDailyLog(
        payload,
        req.user!
      );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Daily tracking saved successfully",
      data: result
    });
  }
);

// 8. GET DAILY LOGS
const getDailyLogs = catchAsync(
  async (req: Request, res: Response) => {
    const date = req.query.date;

    if (date !== undefined && typeof date !== "string") {
      throw new Error("Invalid date query");
    }

    const result =
      await periodTrackerService.getDailyLogs(
        req.user!,
        date
      );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Daily tracking retrieved successfully",
      data: result
    });
  }
);

// 9. UPDATE SETTINGS
const updateTrackingSettings = catchAsync(
  async (req: Request, res: Response) => {
    const payload: IUpdatePeriodSettingsPayload =
      req.body;

if (!req.user?.id) {
  throw new AppError(httpStatus.UNAUTHORIZED, "Unauthorized");
}
    const result =
      await periodTrackerService.updateTrackingSettings(
        payload,
        req.user!
      );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Tracking settings updated successfully",
      data: result
    });
  }
);

// 10. GET CYCLE INSIGHTS
const getCycleInsights = catchAsync(
  async (req: Request, res: Response) => {
    const result =
      await periodTrackerService.getCycleInsights(
        req.user!
      );

 if (!req.user?.id) {
  throw new AppError(httpStatus.UNAUTHORIZED, "Unauthorized");
}
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Cycle insights retrieved successfully",
      data: result
    });
  }
);

export const periodTrackerController = {
  createPeriodTracker,
  getMyPeriodTracker,
  getPeriodHistory,
  createPeriodCycle,
  updatePeriodCycle,
  getCycleCalendar,
  createDailyLog,
  getDailyLogs,
  updateTrackingSettings,
  getCycleInsights
};
