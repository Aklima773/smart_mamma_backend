import { Request, Response } from "express";
import httpStatus from "http-status";
import { createSessionValidation } from "./generalSession.validation.js";
import { AppError } from "../../utils/AppError.js";
import { GeneralSessionService } from "./generalSession.service.js";
import { sendResponse } from "../../utils/sendResponse.js";

const parseDataField = (req: Request) => {
  // frontend sends FormData: data = JSON string + files
  if (req.body.data) {
    try {
      return JSON.parse(req.body.data);
    } catch {
      return req.body;
    }
  }
  return req.body;
};

const createSession = async (req: Request, res: Response) => {
  const rawData = parseDataField(req);

  // importantPoints may come as stringified array
  if (typeof rawData.importantPoints === "string") {
    try { rawData.importantPoints = JSON.parse(rawData.importantPoints);

     } catch {

     }
  }
  const payload = createSessionValidation.parse(rawData);

  const files = req.files as any;
  const result = await GeneralSessionService.createSession(
    payload as any,
    files,
    (req as any).user
  );
  res.status(httpStatus.CREATED).json({
    success: true,
    message: "Session created. Coupon generated.",
    data: result,
  });
};

const getPublicSessions = async (req: Request, res: Response) => {
  const userId = (req as any).user?.id;
  const result = await GeneralSessionService.getPublicSessions(
    {
      category: req.query.category as any,
      search: req.query.search as string,
      page: Number(req.query.page),
      limit: Number(req.query.limit),
    },
    userId
  );
  res.json({ success: true,
      message:"Please Apply a Valid Copun to Play any Session",
     data: result.data, meta: result.meta });
};

const getSessionBySlug = async (req: Request, res: Response) => {
  const user = (req as any).user;

    const slug = req.params.slug;

  if (typeof slug !== "string" ) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Invalid session slug"
    );
  }

  const result = await GeneralSessionService.getSessionBySlug(

    slug,
    user?.id,
    user?.role
  );
  res.json({ success: true,
    message: "General Session Retrive Successfully",
     data: result });
};

const applySessionCoupon = 
  async (req: Request, res: Response) => {
    const  sessionId  = req.params.sessionId as string;
    const { couponCode } = req.body;
    const user = req.user!;

    const result = await GeneralSessionService.applySessionCoupon(
      sessionId,
      couponCode,
      user
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: result.message,
      data: result,
    });
  };


const getMyEnrollments = async (req: Request, res: Response) => {
  const result = await GeneralSessionService.getMyEnrollments(
    (req as any).user.id,
    req.query.category as any
  );
  res.json({ success: true,
    message: "My Enrollment Data Retrive successfully.", data: result });
};

const getSpecialistSessions = async (req: Request, res: Response) => {

  const result = await GeneralSessionService.getSpecialistSessions(
    (req as any).user
  );
  res.json({ success: true,
    message: "Get Specialist Session successfully.",
     data: result });
};


const getSessionsBySpecialistId =  async (req: Request, res: Response) => {

      const specialistId = req.params.specialistId;

    
      if (typeof specialistId !== "string" || !specialistId) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Invalid specialist ID"
      );
    }

    const result = await GeneralSessionService.getSessionsBySpecialistId(
        specialistId
      );

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Specialist sessions retrieved successfully",
      data: result,
    });
  };


const updateStatus = async (req: Request, res: Response) => {

      const id = req.params.id;

  if (!id || typeof id !== "string") {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Invalid session ID"
    );
  }
  const result = await GeneralSessionService.updateStatus(
    id,
    req.body.status,
    (req as any).user
  );
  res.json({ success: true,
    message: "Update Status of Session successfully.",
     data: result });
};

const deleteSession = async (req: Request, res: Response) => {

    
      const id = req.params.id;

  if (!id || typeof id !== "string") {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Invalid session ID"
    );
  }
  const result = await GeneralSessionService.deleteSession(
    id,
    (req as any).user
  );
  res.json({ success: true,
    
    message:"Session Delete Successfully",
    data: result });
};

export const GeneralSessionController = {
  createSession,
  getPublicSessions,
  getSessionBySlug,
  getMyEnrollments,
  getSpecialistSessions,
  updateStatus,
  deleteSession,
  getSessionsBySpecialistId,
  applySessionCoupon
};