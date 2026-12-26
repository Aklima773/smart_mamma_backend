
import { Request, Response } from "express";
import httpStatus from "http-status";
import { sendResponse } from "../../utils/sendResponse.js";

import { sessionCommentService } from "./sessionComment.service.js";



const createComment =  async ( req: Request,res: Response ) => {
    const sessionId  = req.params.sessionId as string;
    const  {content}  = req.body;
    const user = req.user!;

    const result =
      await sessionCommentService.createComment(
        sessionId,
        content,
        user
      );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Comment created successfully",
      data: result,
    });
  };




const replyToComment =async (req: Request, res: Response) => {
    const sessionId = req.params.sessionId as string;
    const commentId = req.params.commentId as string;
    const { content } = req.body;
    const user = req.user!;

    const result =
      await sessionCommentService.replyToComment(
        sessionId,
        commentId,
        content,
        user
      );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Reply added successfully",
      data: result,
    });
  };


const getSessionComments = 
  async (
    req: Request,
    res: Response
  ) => {
    const sessionId = req.params.sessionId as string;
    const user = req.user!;

  

    const page = Math.max(
      1,
      Number(req.query.page) || 1
    );

    const limit = Math.min(
      50,
      Math.max(1, Number(req.query.limit) || 10)
    );

    const result =
      await sessionCommentService.getSessionComments(
        sessionId,
        user,
        page,
        limit
      );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Session comments retrieved successfully",
      data: result,
    });
  };



export const sessionCommentController = {
  createComment,
  replyToComment,
  getSessionComments,
};
