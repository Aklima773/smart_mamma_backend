import { randomBytes } from "node:crypto";
import { prisma } from "../../lib/prisma";
import  httpStatus  from 'http-status';
import { AppError } from "../../utils/AppError";

const createCoupon = async (
  sessionId: string,
  payload: {
    allowedEmail?: string;
    maxRedemptions?: number;
    expiresAt?: Date;
  }
) => {
  const session = await prisma.generalSession.findUnique({
    where: {
      id: sessionId,
    },
  });

  if (!session) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Session not found"
    );
  }

  const code = `FREE-${randomBytes(4)
    .toString("hex")
    .toUpperCase()}`;


  const coupon = await prisma.sessionCoupon.create({
    data: {
      code,
      sessionId,
      allowedEmail: payload.allowedEmail?.trim().toLowerCase(),
      maxRedemptions: payload.maxRedemptions ?? 100,
      expiresAt: payload.expiresAt,
    },
  });

  return coupon;
};

const redeemCoupon = async (
  code: string,
  userId: string
) => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
  });

  if (!user || !user.email) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Registered user not found"
    );
  }

  const coupon = await prisma.sessionCoupon.findUnique({
    where: {
      code: code.trim().toUpperCase(),
    },
    include: {
      session: true,
    },
  });

  if (!coupon || !coupon.isActive) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Invalid coupon"
    );
  }

  if (coupon.expiresAt && coupon.expiresAt <= new Date()) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Coupon has expired"
    );
  }

  if (coupon.session.status !== "PUBLISHED") {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Session is not available"
    );
  }

  // Check registered email
  if (
    coupon.allowedEmail &&
    coupon.allowedEmail.toLowerCase() !== user.email.toLowerCase()
  ) {
    throw new AppError(
      httpStatus.FORBIDDEN,
      "This coupon is not assigned to your email"
    );
  }

  // Check existing enrollment
  const existingEnrollment =
    await prisma.sessionEnrollment.findUnique({
      where: {
        sessionId_userId: {
          sessionId: coupon.sessionId,
          userId,
        },
      },
    });

  if (existingEnrollment) {
    throw new AppError(
      httpStatus.CONFLICT,
      "You already have access to this session"
    );
  }

  // Transaction: reserve coupon and create enrollment
  const enrollment = await prisma.$transaction(async (tx) => {
    const updatedCoupon = await tx.sessionCoupon.updateMany({
      where: {
        id: coupon.id,
        isActive: true,
        usedCount: {
          lt: coupon.maxRedemptions,
        },
      },
      data: {
        usedCount: {
          increment: 1,
        },
      },
    });

    if (updatedCoupon.count === 0) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        "Coupon redemption limit reached"
      );
    }

    return tx.sessionEnrollment.create({
      data: {
        sessionId: coupon.sessionId,
        userId,
        couponId: coupon.id,
      },
      include: {
        session: true,
        coupon: true,
      },
    });
  });

  return enrollment;
};