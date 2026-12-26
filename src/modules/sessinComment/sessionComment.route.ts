
import express from "express";
import { sessionCommentController } from "./sessionComment.controller.js";
import { auth } from "../../middlewares/auth.js";
import { Role } from "../../../prisma/src/generated/prisma/enums.js";
const router = express.Router();


// Get comments and replies
router.get(
  "/:sessionId",
  sessionCommentController.getSessionComments
);


// Create a new comment
router.post(
  "/:sessionId",
  auth(Role.USER,Role.SPECIALIST,Role.ADMIN,Role.SUPER_ADMIN,Role.CONTENT_WRITER),
  sessionCommentController.createComment
);


// Reply to a comment or an existing reply
router.post(
  "/:sessionId/comments/:commentId/reply",
  auth(Role.USER,Role.SPECIALIST,Role.ADMIN,Role.SUPER_ADMIN,Role.CONTENT_WRITER),
  sessionCommentController.replyToComment
);


export const sessionCommentRoutes = router;
