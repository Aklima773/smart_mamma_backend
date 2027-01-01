
import { UploadApiResponse } from "cloudinary";
import { cloudinary } from "../../lib/cloudinary.js";
import ejs from "ejs";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import {
    IApplyAsSpecialistPayload,
    IApproveSpecialistPayload,
    IUpdateSpecialistProfilePayload,
    IVerifySpecialistEmailPayload,
} from "./specialist.interface.js";
import httpStatus from "http-status";
import config from "../../config/index.js";
import { redisClient } from "../../lib/redis.js";
import path from "node:path";
import { transporter } from "../../lib/nodemailer.js";
import crypto from "crypto";
import { RequestUser } from "../../middlewares/auth.js";
import {
    Role,
    ScheduleStatus,
    SpecialistVerificationStatus,
} from "../../../prisma/src/generated/prisma/enums.js";
import bcrypt from "bcryptjs";
import { SpecialistWhereInput } from "../../../prisma/src/generated/prisma/models.js";
import generateRandomPassword from "../../utils/randomPassword.js";
import { IQuery } from "../../interfaces/index.js";

// ======================================================
// APPLY AS SPECIALIST
// ======================================================

const applyAsSpecialist = async (
    payload: IApplyAsSpecialistPayload,
    resume: Express.Multer.File | null,
    additionalFiles: Express.Multer.File[],
) => {
    if (!payload?.user?.email || !payload?.user?.name || !payload?.specialist) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Invalid user or specialist data",
        );
    }

    if (!resume) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Resume is required",
        );
    }

    const isUserExists = await prisma.user.findUnique({
        where: {
            email: payload.user.email,
        },
    });

    if (isUserExists) {
        throw new AppError(
            httpStatus.CONFLICT,
            "User Already Exists With This Email",
        );
    }

    const resumeUploadResult = await new Promise<UploadApiResponse>(
        (resolve, reject) => {
            cloudinary.uploader
                .upload_stream(
                    {
                        resource_type: "auto",
                    },
                    async (error, result) => {
                        if (error) {
                            return reject(error);
                        }

                        if (!result) {
                            return reject(
                                new AppError(
                                    httpStatus.INTERNAL_SERVER_ERROR,
                                    "No result returned from Cloudinary",
                                ),
                            );
                        }

                        resolve(result);
                    },
                )
                .end(resume.buffer);
        },
    );

    console.log({ resumeUploadResult });

    const additionalFilesUploadResults = await Promise.all(
        additionalFiles.map((file) => {
            return new Promise<UploadApiResponse>((resolve, reject) => {
                cloudinary.uploader
                    .upload_stream(
                        {
                            resource_type: "auto",
                        },
                        async (error, result) => {
                            if (error) {
                                return reject(error);
                            }

                            if (!result) {
                                return reject(
                                    new Error("No result returned from Cloudinary"),
                                );
                            }

                            resolve(result);
                        },
                    )
                    .end(file.buffer);
            });
        }),
    );

    console.log({ additionalFilesUploadResults });

    const specialistApplication = await prisma.user.create({
        data: {
            ...payload.user,
            role: Role.SPECIALIST,
            needPasswordChange: true,
            specialist: {
                create: {
                    name: payload.user.name,
                    email: payload.user.email,
                    ...payload.specialist,
                    resume: resumeUploadResult.secure_url,
                    resumePublicId: resumeUploadResult.public_id,
                    additionalFiles: additionalFilesUploadResults.map((file) => ({
                        url: file.secure_url,
                        publicId: file.public_id,
                    })),
                },
            },
        },
        include: {
            specialist: true,
        },
    });

    const expirationSeconds = 60 * 60;

    const otpKey = `specialist-application-otp:${payload.user.email}`;
    const otpValue = crypto.randomInt(100000, 1000000).toString();

    if (config.node_env === "development") {
        console.log(
            `[dev] Specialist application OTP for ${payload.user.email}: ${otpValue}`,
        );
    }

    await redisClient.set(otpKey, otpValue, {
        expiration: {
            type: "EX",
            value: expirationSeconds,
        },
    });

    const templatePath = path.join(
        process.cwd(),
        "src/templates/registration-user-otp.ejs",
    );

    const templateData = {
        name: payload.user.name,
        email: payload.user.email,
        otp: otpValue,
        expirationMinutes: expirationSeconds / 60,
    };

    const html = await ejs.renderFile(templatePath, templateData);

    await transporter.sendMail({
        from: config.email_sender,
        to: payload.user.email,
        subject: "Specialist Application - Email Verification",
        html,
    });

    return specialistApplication;
};

// ======================================================
// VERIFY SPECIALIST EMAIL
// ======================================================

const verifySpecialistEmail = async (
    payload: IVerifySpecialistEmailPayload,
) => {
    const otp = payload.otp;
    const email = payload.email.trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({
        where: {
            email,
            role: Role.SPECIALIST,
        },
    });

    if (!existingUser) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Specialist Application Not Found. Please Apply Again.",
        );
    }

    if (existingUser.emailVerified) {
        throw new AppError(
            httpStatus.CONFLICT,
            "Email Already Verified",
        );
    }

    const otpKey = `specialist-application-otp:${email}`;

    const redisOtp = await redisClient.get(otpKey);

    if (!redisOtp) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "OTP Expired. Your Application Window Has Closed, Please Apply Again.",
        );
    }

    if (redisOtp !== otp) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "OTP Does Not Match",
        );
    }

    await redisClient.del(otpKey);

    const verifiedUser = await prisma.user.update({
        where: {
            id: existingUser.id,
        },
        data: {
            emailVerified: true,
        },
        omit: {
            password: true,
        },
        include: {
            specialist: true,
        },
    });

    return verifiedUser;
};

// ======================================================
// APPROVE SPECIALIST
// ======================================================

const approveSpecialist = async (
    payload: IApproveSpecialistPayload,
    reviewer: RequestUser,
) => {
    const {
        specialistId,
        verificationStatus,
        rejectionReason,
    } = payload;

    if (!specialistId) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Specialist ID is required",
        );
    }

    const existingSpecialist = await prisma.specialist.findUnique({
        where: {
            id: specialistId,
        },
        include: {
            user: true,
        },
    });

    if (!existingSpecialist) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Specialist Application Not Found",
        );
    }

    if (existingSpecialist.isDeleted) {
        throw new AppError(
            httpStatus.GONE,
            "Specialist Application Has Been Deleted",
        );
    }

    if (!existingSpecialist.user.emailVerified) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Specialist Has Not Verified Their Email Yet. Application Cannot Be Reviewed.",
        );
    }

    if (
        existingSpecialist.verificationStatus !==
        SpecialistVerificationStatus.PENDING
    ) {
        throw new AppError(
            httpStatus.CONFLICT,
            `Specialist Application Has Already Been ${existingSpecialist.verificationStatus.toLowerCase()}`,
        );
    }

    if (
        verificationStatus === SpecialistVerificationStatus.REJECTED &&
        !rejectionReason
    ) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "Rejection Reason Is Required When Rejecting A Doctor Application",
        );
    }

    const isApproved =
        verificationStatus === SpecialistVerificationStatus.APPROVED;

    const randomSpecialistPassword = isApproved
        ? generateRandomPassword()
        : undefined;

    if (config.node_env === "development" && randomSpecialistPassword) {
        console.log(
            `[dev] Random Password plain text: ${randomSpecialistPassword}`,
        );
    }

    const hashedPassword = randomSpecialistPassword
        ? await bcrypt.hash(
            randomSpecialistPassword,
            Number(config.bcrypt_salt_rounds),
        )
        : undefined;

    const updatedSpecialist = await prisma.specialist.update({
        where: {
            id: specialistId,
        },
        data: {
            verificationStatus,
            rejectionReason:
                verificationStatus === SpecialistVerificationStatus.REJECTED
                    ? rejectionReason
                    : null,
            reviewedBy: reviewer.id,
            reviewedAt: new Date(),

            ...(hashedPassword
                ? {
                    user: {
                        update: {
                            password: hashedPassword,
                        },
                    },
                }
                : {}),
        },
    });

    const templatePath = path.join(
        process.cwd(),
        `src/templates/${
            isApproved
                ? "specialist-application-approved.ejs"
                : "specialist-application-rejected.ejs"
        }`,
    );

    const templateData = {
        name: updatedSpecialist.name,
        reason: updatedSpecialist.rejectionReason,
        password: isApproved ? randomSpecialistPassword : undefined,
    };

    const html = await ejs.renderFile(templatePath, templateData);

    await transporter.sendMail({
        from: config.email_sender,
        to: existingSpecialist.user.email,
        subject: isApproved
            ? "Your specialist Application Has Been Approved"
            : "Your specialist Application Has Been Rejected",
        html,
    });

    return updatedSpecialist;
};

// ======================================================
// GET ALL SPECIALISTS (ADMIN)
// ======================================================

const getAllSpecialist = async (query: IQuery) => {
    const limit = query.limit ? Number(query.limit) : 10;
    const page = query.page ? Number(query.page) : 1;
    const skip = (page - 1) * limit;

    const sortBy = query.sortBy || "createdAt";
    const sortOrder = query.sortOrder || "desc";

    const andConditions: SpecialistWhereInput[] = [];

    if (query.searchTerm) {
        andConditions.push({
            OR: [
                {
                    name: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    email: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    specialization: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    licenseNumber: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
            ],
        });
    }

    if (query.specialization) {
        andConditions.push({
            specialization: {
                equals: query.specialization,
                mode: "insensitive",
            },
        });
    }

    if (query.email) {
        andConditions.push({
            email: {
                contains: query.email,
                mode: "insensitive",
            },
        });
    }

    if (query.licenseNumber) {
        andConditions.push({
            licenseNumber: {
                equals: query.licenseNumber,
                mode: "insensitive",
            },
        });
    }

    if (query.verificationStatus) {
        andConditions.push({
            verificationStatus:
                query.verificationStatus as SpecialistVerificationStatus,
        });
    }

    andConditions.push({
        isDeleted: false,
    });

    const allSpecialist = await prisma.specialist.findMany({
        where: {
            AND: andConditions,
        },

        take: limit,
        skip,

        orderBy: {
            [sortBy]: sortOrder,
        },

        include: {
            user: {
                omit: {
                    password: true,
                },
            },
        },
    });

    const totalSpecialistCount = await prisma.specialist.count({
        where: {
            AND: andConditions,
        },
    });

    return {
        data: allSpecialist,
        meta: {
            page,
            limit,
            total: totalSpecialistCount,
            totalPages: Math.ceil(totalSpecialistCount / limit),
        },
    };
};

// ======================================================
// UPDATE SPECIALIST PROFILE
// ======================================================

const updateSpecialistProfile = async (
    payload: IUpdateSpecialistProfilePayload,
    user: RequestUser,
) => {
    const existingSpecialist = await prisma.specialist.findUnique({
        where: {
            userId: user.id,
        },
    });

    if (!existingSpecialist) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Specialist Profile Not Found",
        );
    }

    const updatedSpecialist = await prisma.specialist.update({
        where: {
            id: existingSpecialist.id,
        },
        data: payload,
    });

    // syncSpecialistEmbedding(updatedSpecialist.id);

    return updatedSpecialist;
};

// ======================================================
// GET AVAILABLE SPECIALISTS BY TODAY'S SCHEDULE
// BANGLADESH TIMEZONE: ASIA/DHAKA (UTC+6)
// ======================================================

const getAvailableSpecialistByTodaysSchedule = async (
    query: IQuery,
) => {
    const limit = query.limit ? Number(query.limit) : 10;
    const page = query.page ? Number(query.page) : 1;
    const skip = (page - 1) * limit;

    const sortBy = query.sortBy || "createdAt";
    const sortOrder = query.sortOrder || "desc";

    // Bangladesh timezone offset (UTC+6)
    const BD_OFFSET_MS = 6 * 60 * 60 * 1000;

    // Current UTC timestamp
    const now = new Date();

    // Get current Bangladesh date
    const bdNow = new Date(
        now.getTime() + BD_OFFSET_MS,
    );

    // Bangladesh today's midnight converted to UTC
    const startOfToday = new Date(
        Date.UTC(
            bdNow.getUTCFullYear(),
            bdNow.getUTCMonth(),
            bdNow.getUTCDate(),
        ) - BD_OFFSET_MS,
    );

    // Bangladesh tomorrow's midnight converted to UTC
    const startOfTomorrow = new Date(
        startOfToday.getTime() + 24 * 60 * 60 * 1000,
    );

    // Shared schedule filter
    const scheduleWhere = {
        isDeleted: false,
        status: ScheduleStatus.PUBLISHED,
        availableSlots: {
            gt: 0,
        },
        startDateTime: {
            gte: startOfToday,
            lt: startOfTomorrow,
        },
      
    };

    const andConditions: SpecialistWhereInput[] = [
        {
            isDeleted: false,
        },
        {
            verificationStatus: SpecialistVerificationStatus.APPROVED,
        },
        {
            schedules: {
                some: scheduleWhere,
            },
        },
    ];

    if (query.searchTerm) {
        andConditions.push({
            OR: [
                {
                    name: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    specialization: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
            ],
        });
    }

    if (query.specialization) {
        andConditions.push({
            specialization: {
                equals: query.specialization,
                mode: "insensitive",
            },
        });
    }

    const availableSpecialist = await prisma.specialist.findMany({
        where: {
            AND: andConditions,
        },

        take: limit,
        skip,

        orderBy: {
            [sortBy]: sortOrder,
        },

        select: {
            id: true,
            name: true,
            specialization: true,
            licenseNumber: true,
            qualifications: true,
            experienceYears: true,
            bio: true,
            consultationFee: true,
            createdAt: true,

            schedules: {
                where: scheduleWhere,

                orderBy: {
                    startDateTime: "asc",
                },

                select: {
                    id: true,
                    startDateTime: true,
                    endDateTime: true,
                    availableSlots: true,
                    totalSlots: true,
                },
            },
        },
    });

    const totalAvailableSpecialistCount =
        await prisma.specialist.count({
            where: {
                AND: andConditions,
            },
        });

    return {
        data: availableSpecialist,
        meta: {
            page,
            limit,
            total: totalAvailableSpecialistCount,
            totalPages: Math.ceil(
                totalAvailableSpecialistCount / limit,
            ),
        },
    };
};

// ======================================================
// GET ALL PUBLIC SPECIALISTS
// ======================================================

const getAllSpecialistListPublic = async (
    query: IQuery,
) => {
    const limit = query.limit ? Number(query.limit) : 10;
    const page = query.page ? Number(query.page) : 1;
    const skip = (page - 1) * limit;

    const sortBy = query.sortBy || "createdAt";
    const sortOrder = query.sortOrder || "desc";

    const andConditions: SpecialistWhereInput[] = [
        {
            isDeleted: false,
        },
        {
            verificationStatus: SpecialistVerificationStatus.APPROVED,
        },
    ];

    if (query.searchTerm) {
        andConditions.push({
            OR: [
                {
                    name: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    specialization: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
                {
                    qualifications: {
                        contains: query.searchTerm,
                        mode: "insensitive",
                    },
                },
            ],
        });
    }

    if (query.specialization) {
        andConditions.push({
            specialization: {
                equals: query.specialization,
                mode: "insensitive",
            },
        });
    }

    const allSpecialists = await prisma.specialist.findMany({
        where: {
            AND: andConditions,
        },

        take: limit,
        skip,

        orderBy: {
            [sortBy]: sortOrder,
        },

        select: {
            id: true,
            name: true,
            specialization: true,
            licenseNumber: true,
            qualifications: true,
            experienceYears: true,
            bio: true,
            consultationFee: true,
            createdAt: true,
        },
    });

    const totalSpecialistCount = await prisma.specialist.count({
        where: {
            AND: andConditions,
        },
    });

    return {
        data: allSpecialists,
        meta: {
            page,
            limit,
            total: totalSpecialistCount,
            totalPages: Math.ceil(
                totalSpecialistCount / limit,
            ),
        },
    };
};

// ======================================================
// GET SINGLE SPECIALIST PUBLIC PROFILE
// ======================================================

const getSingleSpecialistPublicProfile = async (
    specialistId: string,
) => {
    const specialist = await prisma.specialist.findUnique({
        where: {
            id: specialistId,
            isDeleted: false,
            verificationStatus: SpecialistVerificationStatus.APPROVED,
        },

        select: {
            id: true,
            name: true,
            specialization: true,
            licenseNumber: true,
            qualifications: true,
            experienceYears: true,
            bio: true,
            consultationFee: true,
            createdAt: true,
        },
    });

    if (!specialist) {
        throw new AppError(
            httpStatus.NOT_FOUND,
            "Specialist Not Found",
        );
    }

    return specialist;
};

// ======================================================
// EXPORT SERVICES
// ======================================================

export const SpecialistServices = {
    applyAsSpecialist,
    verifySpecialistEmail,
    approveSpecialist,
    getAllSpecialist,
    updateSpecialistProfile,
    getAvailableSpecialistByTodaysSchedule,
    getAllSpecialistListPublic,
    getSingleSpecialistPublicProfile,
};
