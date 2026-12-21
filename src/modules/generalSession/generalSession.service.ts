import slugify from "slugify";
import { randomBytes } from "node:crypto";
import httpStatus from "http-status";
import { prisma } from "../../lib/prisma";
import { cloudinary } from "../../lib/cloudinary";
import { AppError } from "../../utils/AppError";
import { RequestUser } from "../../middlewares/auth";
import {
  ICreateGeneralSessionPayload,
  ISessionFilter,
  IUpdateGeneralSessionPayload,
} from "./generalSession.interface";
import { Prisma } from "../../../prisma/src/generated/prisma/client";


const generateUniqueSlug = async (title: string) => {
  let base = slugify(title, { lower: true, strict: true });
  let slug = base;
  let count = 1;
  while (await prisma.generalSession.findUnique({ where: { slug } })) {
    slug = `${base}-${count++}`;
  }
  return slug;
};

const uploadBufferToCloudinary = (
  buffer: Buffer,
  options: any
): Promise<any> => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      options,
      (error, result) => {
        if (error) reject(error);
        else if (result) resolve(result);
        else reject(new Error("Upload failed"));
      }
    );
    stream.end(buffer);
  });
};

// VIDEO UPLOAD BY CATEGORY FOLDER
const uploadSessionVideo = async (
  file: Express.Multer.File,
  title: string,
  category: string
) => {
  const slug = slugify(title, { lower: true, strict: true });
  const categoryFolder = category.toLowerCase(); // pregnancy, nutrition...
  const folder = `smartmamma/sessions/${categoryFolder}`;

  return uploadBufferToCloudinary(file.buffer, {
    resource_type: "video",
    folder,
    public_id: `${slug}-${Date.now()}`,
  });
};

const uploadThumbnail = async (
  file: Express.Multer.File,
  title: string,
  category: string
) => {
  const slug = slugify(title, { lower: true, strict: true });
  const folder = `smartmamma/sessions/${category.toLowerCase()}/thumbnails`;
  return uploadBufferToCloudinary(file.buffer, {
    resource_type: "image",
    folder,
    public_id: `${slug}-thumb-${Date.now()}`,
    transformation: [{ width: 1280, height: 720, crop: "fill" }],
  });
};

// ---------- CREATE ----------
const createSession = async (
  payload: ICreateGeneralSessionPayload,
  files: { video?: Express.Multer.File[]; thumbnail?: Express.Multer.File[] },
  user: RequestUser
) => {
  const videoFile = files?.video?.[0];
  if (!videoFile) {
    throw new AppError(httpStatus.BAD_REQUEST, "Session video is required");
  }

  const specialist = await prisma.specialist.findUnique({
    where: { userId: user.id },
  });
  if (!specialist) {
    throw new AppError(httpStatus.NOT_FOUND, "Specialist not found");
  }

  const slug = await generateUniqueSlug(payload.title);

  // 1. Upload video to category folder
  const uploadedVideo = await uploadSessionVideo(
    videoFile,
    payload.title,
    payload.category
  );

  // 2. Upload thumbnail (optional)
let thumbUrl: string | undefined;
let thumbPublicId: string;

  if (files?.thumbnail?.[0]) {
    try {
      const uploadedThumb = await uploadThumbnail(
        files.thumbnail[0],
        payload.title,
        payload.category
      );
      thumbUrl = uploadedThumb.secure_url;
      thumbPublicId = uploadedThumb.public_id;
    } catch (e) {
      // thumbnail fail should not block, just log
      console.error("Thumbnail upload failed", e);
    }
  }

  try {
    // 3. Create session + optional coupon in transaction
    const result = await prisma.$transaction(async (tx) => {
      const session = await tx.generalSession.create({
        data: {
          title: payload.title,
          slug,
          description: payload.description,
          importantPoints: payload.importantPoints || [],
          category: payload.category,
          categorySlug: slug,
          videoUrl: uploadedVideo.secure_url,
          videoPublicId: uploadedVideo.public_id,
          videoDuration: Math.ceil(uploadedVideo.duration || 0),
          thumbnailUrl: thumbUrl,
          thumbnailPublicId: thumbPublicId,
          status: "DRAFT",
          specialistId: specialist.id,
        },
      });

      let coupon = null;
      if (payload.autoCreateCoupon !== false) {
        const code =
          payload.customCouponCode?.trim().toUpperCase() ||
          `FREE-${randomBytes(4).toString("hex").toUpperCase()}`;


const existingCoupon = await tx.sessionCoupon.findUnique({
    where: {
      code_sessionId: {
        code,
        sessionId: session.id,
      },
    },
  });

  if (existingCoupon) {
    throw new AppError(
      httpStatus.CONFLICT,
      "Coupon already exists for this session"
    );
  }

        coupon = await tx.sessionCoupon.create({
          data: {
            code,
            sessionId: session.id,
            allowedEmail: payload.couponAllowedEmail?.toLowerCase(),
            maxRedemptions: payload.couponMaxRedemptions ?? 100,
            expiresAt: payload.couponExpiresAt
              ? new Date(payload.couponExpiresAt)
              : undefined,
          },
        });
      }
      return { session, coupon };
    });

    return result;
  } catch (error: any) {
    // rollback cloudinary uploads
    await cloudinary.uploader.destroy(uploadedVideo.public_id, {
      resource_type: "video",
    });

 

    // if (thumbPublicId) {
    //   await cloudinary.uploader.destroy(thumbPublicId, {
    //     resource_type: "image",
    //   });
    // }
    if (error.code === "P2002") {
      throw new AppError(httpStatus.CONFLICT, "Coupon code already exists");
    }
    throw error;
  }
};

// ---------- PUBLIC LIST WITH FILTER ----------
const getPublicSessions = async (filters: ISessionFilter, userId?: string) => {
  const page = Number(filters.page) || 1;
  const limit = Number(filters.limit) || 12;
  const skip = (page - 1) * limit;

  const where: Prisma.GeneralSessionWhereInput = {
    status: "PUBLISHED",
    ...(filters.category ? { category: filters.category } : {}),
    ...(filters.search
      ? {
          OR: [
            { title: { contains: filters.search, mode: "insensitive" } },
            { description: { contains: filters.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [sessions, total] = await Promise.all([
    prisma.generalSession.findMany({
      where,
      include: {
        specialist: {
          include: { user: { select: { name: true, imageUrl: true } } },
        },
        _count: { select: { enrollments: true } },
        // check if current user enrolled
        enrollments: userId
          ? { where: { userId, status: "ACTIVE" }, select: { id: true } }
          : false,
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.generalSession.count({ where }),
  ]);

  // Hide videoUrl if not enrolled
  const data = sessions.map((s: any) => {
    const isEnrolled = s.enrollments?.length > 0;
    return {
      id: s.id,
      title: s.title,
      slug: s.slug,
      description: s.description,
      importantPoints: s.importantPoints,
      category: s.category,
      thumbnailUrl: s.thumbnailUrl,
      videoDuration: s.videoDuration,
      status: s.status,
      specialistName: s.specialist?.user?.name,
      specialistImage: s.specialist?.user?.imageUrl,
      totalEnrollments: s._count.enrollments,
      isEnrolled,
      isLocked: !isEnrolled,
      // only expose video if enrolled
      videoUrl: isEnrolled ? s.videoUrl : null,
      createdAt: s.createdAt,
    };
  });

  return {
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    data,
  };
};

// ---------- SINGLE DETAILS ----------
const getSessionBySlug = async (slug: string, userId?: string, userRole?: string) => {
  const session: any = await prisma.generalSession.findUnique({
    where: { slug },
    include: {
      specialist: {
        include: { user: { select: { id: true, name: true, imageUrl: true } } },
      },
      _count: { select: { enrollments: true } },
    },
  });
  if (!session) throw new AppError(httpStatus.NOT_FOUND, "Session not found");
  if (session.status !== "PUBLISHED") {

    // allow owner/admin to see draft
    const isOwner = session.specialist?.user?.id === userId;
    const isAdmin = userRole === "ADMIN" || userRole === "SUPER_ADMIN";
    if (!isOwner && !isAdmin) {
      throw new AppError(httpStatus.NOT_FOUND, "Session not available");
    }
  }

  let isEnrolled = false;
  if (userId) {
    const en = await prisma.sessionEnrollment.findUnique({
      where: { sessionId_userId: { sessionId: session.id, userId } },
    });
    if (en && en.status === "ACTIVE") isEnrolled = true;
  }



  // if (isEnrolled) {
  //   throw new AppError(403, "Please apply a valid coupon first");
  // }

  const isOwner = session.specialist?.user?.id === userId;
  const canWatch =
    isEnrolled || isOwner || userRole === "ADMIN" || userRole === "SUPER_ADMIN";

  return {
    id: session.id,
    title: session.title,
    slug: session.slug,
    description: session.description,
    importantPoints: session.importantPoints,
    category: session.category,
    thumbnailUrl: session.thumbnailUrl,
    videoDuration: session.videoDuration,
    specialistName: session.specialist?.user?.name,
    totalEnrollments: session._count.enrollments,
    isEnrolled,
    isLocked: !canWatch,
    videoUrl: canWatch ? session.videoUrl : null,
    createdAt: session.createdAt,
  };
};

// ...apply enrollment and copon ApplyAsSpecialistValidationZodSchema...
const applySessionCoupon = async (
  sessionId: string,
  couponCode: string,
  user: RequestUser
) => {
  const normalizedCode = couponCode.trim().toUpperCase();

  if (!normalizedCode) {
    throw new AppError(httpStatus.BAD_REQUEST, "Coupon code is required");
  }

  return prisma.$transaction(async (tx) => {

   
    const registeredUser = await tx.user.findUnique({
      where: { id: user.id },
      select: { id: true, email: true },
    });

    if (!registeredUser?.email) {
      throw new AppError(
        httpStatus.NOT_FOUND,
        "User is not Registered"
      );
    }

   
    const session = await tx.generalSession.findUnique({
      where: { id: sessionId },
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

    const existingEnrollment = await tx.sessionEnrollment.findUnique({
      where: {
        sessionId_userId: {
          sessionId,
          userId: user.id,
        },
      },
    });

    if (existingEnrollment?.status === "ACTIVE") {
      throw new AppError(
        httpStatus.CONFLICT,
        "You are already enrolled in this session"
      );
    }

   
    const coupon = await tx.sessionCoupon.findUnique({
      where: {
        code_sessionId: {
          code: normalizedCode,
          sessionId,
        },
      },
    });

    if (!coupon || !coupon.isActive) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Invalid or inactive coupon"
      );
    }

   
    if (
      coupon.allowedEmail &&
      coupon.allowedEmail.toLowerCase() !==
        registeredUser.email.toLowerCase()
    ) {
      throw new AppError(
        httpStatus.FORBIDDEN,
        "This coupon is not assigned to your registered email"
      );
    }

   
    const now = new Date();

    if (coupon.expiresAt && coupon.expiresAt <= now) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Coupon has expired"
      );
    }

    // 7. Atomically reserve one redemption.
    // This prevents usedCount exceeding maxRedemptions
    // when multiple users apply the same coupon simultaneously.

    const redemption = await tx.sessionCoupon.updateMany({
      where: {
        id: coupon.id,
        isActive: true,
        usedCount: {
          lt: coupon.maxRedemptions,
        },
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: now } },
        ],
      },
      data: {
        usedCount: {
          increment: 1,
        },
      },
    });

    if (redemption.count === 0) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Coupon has reached its redemption limit or expired"
      );
    }


    const enrollment = await tx.sessionEnrollment.upsert({
      where: {
        sessionId_userId: {
          sessionId,
          userId: user.id,
        },
      },

      create: {
        sessionId,
        userId: user.id,
        couponId: coupon.id,
        status: "ACTIVE",
      },
      update: {
        status: "ACTIVE",
      },
    });

    return {
      message: "Coupon applied and enrollment successful",
      enrollment,
      session: {
        id: session.id,
        title: session.title,
        slug: session.slug,
      },
    };
  });
};


// ---------- MY ENROLLED ----------
const getMyEnrollments = async (userId: string, category?: string) => {
  const enrollments = await prisma.sessionEnrollment.findMany({
    where: {
      userId,
      status: "ACTIVE",
      ...(category ? { session: { category } } : {}),
    },
    include: {
      session: {
        include: {
          specialist: { include: { user: { select: { name: true } } } },
        },
      },
    },
    orderBy: { enrolledAt: "desc" },
  });
  return enrollments.map((e) => ({
    enrolledAt: e.enrolledAt,
    ...e.session,
    isEnrolled: true,
    isLocked: false,
  }));
};

// ---------- SPECIALIST OWN ----------
const getSpecialistSessions = async (user: RequestUser) => {
  const specialist = await prisma.specialist.findUnique({
    where: { userId: user.id },
  });
  if (!specialist) {
    throw new AppError(httpStatus.NOT_FOUND, "Specialist not found");
  }
  const where: Prisma.GeneralSessionWhereInput =
    user.role === "ADMIN" || user.role === "SUPER_ADMIN"
      ? {}
      : { specialistId: specialist!.id };

  return prisma.generalSession.findMany({
    where,
    include: {
      coupons: true,
      _count: { select: { enrollments: true } },
    },
    orderBy: { createdAt: "desc" },
  });
};

const getSessionsBySpecialistId = async (specialistId: string) => {
  const specialist = await prisma.specialist.findUnique({
    where: {
      id: specialistId,
    },
  });

  if (!specialist) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Specialist not found"
    );
  }

  return prisma.generalSession.findMany({
    where: {
      specialistId: specialist.id,
    },
    include: {
      coupons: true,
      _count: {
        select: {
          enrollments: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });
};

const updateStatus = async (
  id: string,
  status: "PUBLISHED" | "ARCHIVED" | "DRAFT",
  user: RequestUser
) => {
  const session = await prisma.generalSession.findUnique({
    where: { id },
    include: { specialist: true },
  });
  if (!session) throw new AppError(httpStatus.NOT_FOUND, "Session not found");

  const isOwner = session.specialist.userId === user.id;
  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
  if (!isOwner && !isAdmin)
    throw new AppError(httpStatus.FORBIDDEN, "Not allowed");

  return prisma.generalSession.update({ where: { id }, data: { status } });
};

const deleteSession = async (id: string, user: RequestUser) => {
  const session = await prisma.generalSession.findUnique({
    where: { id },
    include: { specialist: true },
  });
  if (!session) throw new AppError(httpStatus.NOT_FOUND, "Session not found");

  const isOwner = session.specialist.userId === user.id;
  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
  if (!isOwner && !isAdmin)
    throw new AppError(httpStatus.FORBIDDEN, "Not allowed");

  await prisma.generalSession.delete({ where: { id } });
  // delete from cloudinary
  await cloudinary.uploader.destroy(session.videoPublicId, {
    resource_type: "video",
  });
  if (session.thumbnailPublicId) {
    await cloudinary.uploader.destroy(session.thumbnailPublicId, {
      resource_type: "image",
    });
  }
  return { deleted: true };
};

export const GeneralSessionService = {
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