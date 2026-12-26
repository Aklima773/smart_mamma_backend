
import { Request, Response } from "express";
import httpStatus from "http-status";
import { periodReportService } from "./periodReport.service.js";
import{
  IGeneratePeriodReportPayload,
} from "./periodReport.interface.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { AppError } from "../../utils/AppError.js";
import { sendResponse } from "../../utils/sendResponse.js";

const generatePeriodReport = catchAsync(
  async (req: Request, res: Response) => {

    if (!req.user?.id) {
      throw new AppError(
        httpStatus.UNAUTHORIZED,
        "Please log in first."
      );
    }

    const payload: IGeneratePeriodReportPayload =
      req.body;

    const result =
      await periodReportService.generatePeriodReport(
        req.user.id,
        payload
      );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: result.message,
      data: result,
    });
  }
);

export const periodReportController = {
  generatePeriodReport,
};
