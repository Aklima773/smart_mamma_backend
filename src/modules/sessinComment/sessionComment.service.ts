
import httpStatus from "http-status";
import { AppError } from "../../utils/AppError.js";
import { RequestUser } from "../../middlewares/auth.js";
import { prisma } from "../../lib/prisma.js";



// checking access 
const checkSessionAccess = async (
  sessionId: string,
  userId: string | null,
) => {
  const session = await prisma.generalSession.findUnique({
    where: {
      id: sessionId,
    },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      specialist: {
        select: {
          userId: true,
        },
      },
    },
  });

  if (!session || session.status !== "PUBLISHED") {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Published session not found"
    );
  }

  if (!userId) {
    return {
      session,
      isCreator: false,
      isEnrolled: false,
      canAccess: false,
    };
  }

  // Check session creator
  const isCreator =
    session.specialist.userId === userId;

  // Check active enrollment
  const enrollment =
    await prisma.sessionEnrollment.findFirst({
      where: {
        sessionId,
        userId,
        status: "ACTIVE",
      },
      select: {
        id: true,
      },
    });

  const isEnrolled = Boolean(enrollment);

  return {
    session,
    isCreator,
    isEnrolled,
    canAccess: isCreator || isEnrolled ,
  };
};




const createComment = async (
  sessionId: string,
  content: string,
  user: RequestUser
) => {

    if (typeof content !== "string") {
  throw new AppError(
    httpStatus.BAD_REQUEST,
    "Comment content must be a string"
  );
}
  const normalizedContent = content?.trim();

  if (!normalizedContent) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Comment content is required"
    );
  }

  if (normalizedContent.length > 2000) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Comment cannot exceed 2000 characters"
    );
  }

  const access = await checkSessionAccess(
    sessionId,
    user.id
  );

  if (!access.canAccess) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      "Only enrolled users can comment on this session"
    );
  }

  const comment = await prisma.sessionComment.create({
    data: {
      sessionId,
      userId: user.id,
      content: normalizedContent,
      parentId: null,
    },
    select: {
      id: true,
      sessionId: true,
      userId: true,
      parentId: true,
      content: true,
      createdAt: true,
      updatedAt: true,
      user: {
        select: {
          id: true,
        },
      },
    },
  });

  return comment;
};



const replyToComment = async (
  sessionId: string,
  commentId: string,
  content: string,
  user: RequestUser
) => {

  const normalizedContent = content?.trim();

  if (!normalizedContent) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Reply content is required"
    );
  }

  if (normalizedContent.length > 2000) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Reply cannot exceed 2000 characters"
    );
  }

  const access = await checkSessionAccess(
    sessionId,
    user.id
  );

  if (!access.canAccess) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      "Only enrolled users and session creator can reply"
    );
  }

  // Find the comment or reply being replied to
  const targetComment =
    await prisma.sessionComment.findFirst({
      where: {
        id: commentId,
        sessionId,
      },
      select: {
        id: true,
        parentId: true,
      },
    });

  if (!targetComment) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Comment not found"
    );
  }

  // If replying to a reply, find its original comment
  const rootCommentId =
    targetComment.parentId ?? targetComment.id;

  // Save all replies under the original comment
  const reply = await prisma.sessionComment.create({
    data: {
      sessionId,
      userId: user.id,
      parentId: rootCommentId,
      content: normalizedContent,
    },
    select: {
      id: true,
      sessionId: true,
      userId: true,
      parentId: true,
      content: true,
      createdAt: true,
      updatedAt: true,
      user: {
        select: {
          id: true,
        },
      },
    },
  });

  return reply;
};

// comment with reply 

const getSessionComments = async (
  sessionId: string,
  _user: RequestUser | undefined,
  page: number,
  limit: number
) => {
 
const session = await prisma.generalSession.findUnique({
    where: {
      id: sessionId,
    },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
    },
  });

  if (!session || session.status !== "PUBLISHED") {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Published session not found"
    );
  }
  const skip = (page - 1) * limit;

  const [comments, total] = await Promise.all([
    prisma.sessionComment.findMany({
      where: {
        sessionId,
        parentId: null,
      },

      orderBy: {
        createdAt: "desc",
      },

      skip,
      take: limit,

      select: {
        id: true,
        sessionId: true,
        userId: true,
        parentId: true,
        content: true,
        createdAt: true,
        updatedAt: true,

        // Comment author
        user: {
          select: {
            id: true,
          },
        },

        // All replies under this comment
        replies: {
          orderBy: {
            createdAt: "asc",
          },

          select: {
            id: true,
            sessionId: true,
            userId: true,
            parentId: true,
            content: true,
            createdAt: true,
            updatedAt: true,

            // Reply author
            user: {
              select: {
                id: true,
              },
            },
          },
        },
      },
    }),

    prisma.sessionComment.count({
      where: {
        sessionId,
        parentId: null,
      },
    }),
  ]);

  return {
    session: {
      id: session.id,
      title:session.title,
      slug:session.slug,
    },

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },

    comments,
  };
};



export const sessionCommentService = {
  createComment,
  replyToComment,
  getSessionComments,
};
