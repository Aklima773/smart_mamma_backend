
import { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { cycleIntelligenceService } from "./cycleintelligence.service.js";


const getCycleIntelligence = catchAsync(
  async (req: Request, res: Response) => {
    const result =
      await cycleIntelligenceService.getCycleIntelligence(
        req.user!
      );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Cycle intelligence retrieved successfully",
      data: result,
    });
  }
);

// Add this method to your existing controller export.
export const cycleIntelligenceController = {
  getCycleIntelligence,
};
