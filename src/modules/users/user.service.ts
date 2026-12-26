
import { prisma } from "../../lib/prisma.js";
import config from "../../config/index.js";
import bcrypt from "bcryptjs";
import httpStatus from "http-status";
import { AppError } from "../../utils/AppError.js";

import {
  ProfilePayload,
  RegisterUserPayload,
  IVerifyEmailPayload,
  UpdateUserPayload,
  UpdateUserRoleStatus,
  UpdateTrackingSettingsPayload,
} from "./user.interface.js";

import {
  ActiveStatus,
  Role,
} from "../../../prisma/src/generated/prisma/enums.js";

import crypto from "crypto";
import { redisClient } from "../../lib/redis.js";
import path from "path";
import ejs from "ejs";
import { transporter } from "../../lib/nodemailer.js";
import { jwtUtils } from "../../utils/jwt.js";
import { SignOptions } from "jsonwebtoken";
import { cloudinary } from "../../lib/cloudinary.js";
import type { UploadApiResponse } from "cloudinary";


// ============================================
// Helper: Prepare Profile Data
// ============================================

const prepareProfileData = (
  profile: ProfilePayload = {}
) => {
  const {
    profilePhoto,
    bio,
    phone,
    dateOfBirth,
    timezone,
  } = profile;

  return {
    ...(profilePhoto !== undefined && { profilePhoto }),
    ...(bio !== undefined && { bio }),
    ...(phone !== undefined && { phone }),
    ...(timezone !== undefined && { timezone }),

    ...(dateOfBirth !== undefined && {
      dateOfBirth:
        dateOfBirth === null
          ? null
          : new Date(dateOfBirth),
    }),
  };
};

// ============================================
// 1. Register User
// ============================================

const registerUserIntoDB = async (
  payload: RegisterUserPayload
) => {
  const { name, password, profile } = payload;

  const email = payload.email.trim().toLowerCase();

  const isUserExist = await prisma.user.findUnique({
    where: { email },
  });

  if (isUserExist) {
    throw new AppError(
      httpStatus.CONFLICT,
      "User with this email already exists"
    );
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(
    password,
    Number(config.bcrypt_salt_rounds)
  );

  // OTP configuration
  const expirationSeconds = 5 * 60;

  const otpKey = `user-registration-otp:${email}`;

  const userRegistrationKey =
    `user-registration-data:${email}`;

  const otpValue = crypto
    .randomInt(100000, 1000000)
    .toString();

  if (config.node_env === "development") {
    console.log(`[dev] OTP ${email}: ${otpValue}`);
  }

  // Prepare registration data for Redis
  const redisUserDataPayload: RegisterUserPayload = {
    name,
    email,
    password: hashedPassword,
    profile: profile ?? {},
  };

  // Store OTP and registration data together
  await redisClient
    .multi()
    .set(otpKey, otpValue, {
      expiration: {
        type: "EX",
        value: expirationSeconds,
      },
    })
    .set(
      userRegistrationKey,
      JSON.stringify(redisUserDataPayload),
      {
        expiration: {
          type: "EX",
          value: expirationSeconds,
        },
      }
    )
    .exec();

  // Prepare OTP email
  const templatePath = path.join(
    process.cwd(),
    "src/templates/registration-user-otp.ejs"
  );

  const templateData = {
    name,
    email,
    otp: otpValue,
    expirationMinutes: expirationSeconds / 60,
  };

  const html = await ejs.renderFile(
    templatePath,
    templateData
  );

  // Send verification email
  await transporter.sendMail({
    from: config.email_sender,
    to: email,
    subject: "Email Verification",
    html,
  });

  return {
    email,
    message: "Verification OTP sent successfully",
    expiresIn: expirationSeconds,
  };
};

// ============================================
// 2. Verify User Email
// ============================================

const verifyUserEmail = async (
  payload: IVerifyEmailPayload
) => {
  const { otp } = payload;

  const email = payload.email.trim().toLowerCase();

  const isUserExist = await prisma.user.findUnique({
    where: { email },
  });

  if (isUserExist) {
    if (
      isUserExist.activeStatus === ActiveStatus.SUSPENDED
    ) {
      throw new AppError(
        httpStatus.FORBIDDEN,
        "User account is suspended"
      );
    }

    if (
      isUserExist.isDeleted ||
      isUserExist.activeStatus === ActiveStatus.DELETED
    ) {
      throw new AppError(
        httpStatus.FORBIDDEN,
        "User account is deleted"
      );
    }

    if (isUserExist.emailVerified) {
      throw new AppError(
        httpStatus.CONFLICT,
        "Email is already verified"
      );
    }

    throw new AppError(
      httpStatus.CONFLICT,
      "User with this email already exists"
    );
  }

  const otpKey = `user-registration-otp:${email}`;

  const userRegistrationKey =
    `user-registration-data:${email}`;

  // Retrieve OTP and registration data
  const [redisOtp, redisUserData] =
    await redisClient.mGet([
      otpKey,
      userRegistrationKey,
    ]);

  if (!redisOtp) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "OTP is invalid or expired"
    );
  }

  if (redisOtp !== otp) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "OTP does not match"
    );
  }

  if (!redisUserData) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Registration session expired. Please register again."
    );
  }

  const userPayload: RegisterUserPayload =
    JSON.parse(redisUserData);

  // Create User and Profile together
  const createdUser = await prisma.user.create({
    data: {
      name: userPayload.name,
      email,
      password: userPayload.password,

      role: Role.USER,
      activeStatus: ActiveStatus.ACTIVE,
      emailVerified: true,

      profile: {
        create: prepareProfileData(
          userPayload.profile
        ),
      },
    },

    omit: {
      password: true,
    },

    include: {
      profile: true,
    },
  }).catch((error) => {
    // Handle concurrent registration requests
    if (error?.code === "P2002") {
      throw new AppError(
        httpStatus.CONFLICT,
        "User with this email already exists"
      );
    }

    throw error;
  });

  // Remove Redis data after successful registration
  try {
    await redisClient.del([
      otpKey,
      userRegistrationKey,
    ]);
  } catch (error) {
    console.error(
      "Failed to remove registration data from Redis",
      error
    );
  }

  // Prepare JWT payload
  const jwtPayload = {
    userId: createdUser.id,
    name: createdUser.name,
    email: createdUser.email,
    role: createdUser.role,
  };

  // Generate access token
  const accessToken = jwtUtils.createToken(
    jwtPayload,
    config.jwt_access_secret,
    config.jwt_access_expires_in as SignOptions
  );

  // Generate refresh token
  const refreshToken = jwtUtils.createToken(
    jwtPayload,
    config.jwt_refresh_secret,
    config.jwt_refresh_expires_in as SignOptions
  );

  // Send welcome email
  // Email failure should not invalidate registration
  try {
    const templatePath = path.join(
      process.cwd(),
      "src/templates/user-welcome-email.ejs"
    );

    const templateData = {
      name: createdUser.name,
    };

    const html = await ejs.renderFile(
      templatePath,
      templateData
    );

    await transporter.sendMail({
      from: config.email_sender,
      to: email,
      subject: "Welcome To Smart Mamma System",
      html,
    });
  } catch (error) {
    console.error(
      "Failed to send welcome email",
      error
    );
  }

  return {
    user: createdUser,
    accessToken,
    refreshToken,
  };
};

// ============================================
// 3. Get My Profile
// ============================================

const getMyProfileFromDB = async (
  userId: string
) => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
      isDeleted: false,
      activeStatus: ActiveStatus.ACTIVE,
    },

    omit: {
      password: true,
    },

    include: {
      profile: true,
    },
  });

  if (!user) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Active user not found"
    );
  }

  return user;
};

// ============================================
// 4. Get All Users
// ============================================

const getAllUsersFromDB = async () => {
  const users = await prisma.user.findMany({
    where: {
      isDeleted: false,

      activeStatus: {
        not: ActiveStatus.DELETED,
      },
    },

    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      activeStatus: true,
      emailVerified: true,
      authProvider: true,
      imageUrl: true,
      createdAt: true,
      updatedAt: true,

      profile: {
        select: {
          profilePhoto: true,
          bio: true,
        },
      },
    },

    orderBy: {
      createdAt: "desc",
    },
  });

  return users;
};

// ============================================
// 5. Update My Profile
// ============================================

const updateMyProfileInDB = async (
  userId: string,
  payload: UpdateUserPayload
) => {
  const { name, ...profileData } = payload;

  const user = await prisma.user.findUnique({
    where: {
      id: userId,
      isDeleted: false,
      activeStatus: ActiveStatus.ACTIVE,
    },

    select: {
      id: true,
    },
  });

  if (!user) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Active user not found"
    );
  }

  // Prepare fields belonging to Profile model
  const preparedProfileData =
    prepareProfileData(profileData);

  // Update User and Profile together
  const updatedUser = await prisma.user.update({
    where: {
      id: userId,
      isDeleted: false,
      activeStatus: ActiveStatus.ACTIVE,
    },

    data: {
      ...(name !== undefined && { name }),

      profile: {
        upsert: {
          create: preparedProfileData,
          update: preparedProfileData,
        },
      },
    },

    omit: {
      password: true,
    },

    include: {
      profile: true,
    },
  });

  return updatedUser;
};

// ============================================
// 6. Update Tracking Settings
// ============================================

const updateTrackingSettingsInDB = async (
  userId: string,
  payload: UpdateTrackingSettingsPayload
) => {
  const {
    averageCycleLength,
    averagePeriodLength,
    trackingEnabled,
    notificationEnabled,
  } = payload;

  const settings = {
    ...(averageCycleLength !== undefined && {
      averageCycleLength,
    }),

    ...(averagePeriodLength !== undefined && {
      averagePeriodLength,
    }),

    ...(trackingEnabled !== undefined && {
      trackingEnabled,
    }),

    ...(notificationEnabled !== undefined && {
      notificationEnabled,
    }),
  };

  const user = await prisma.user.findUnique({
    where: {
      id: userId,
      isDeleted: false,
      activeStatus: ActiveStatus.ACTIVE,
    },

    select: {
      id: true,
    },
  });

  if (!user) {
    throw new AppError(
      httpStatus.NOT_FOUND,
      "Active user not found"
    );
  }

  // Nested upsert ensures settings are updated
  // only for an active, non-deleted user
  const updatedUser = await prisma.user.update({
    where: {
      id: userId,
      isDeleted: false,
      activeStatus: ActiveStatus.ACTIVE,
    },

    data: {
      profile: {
        upsert: {
          create: settings,
          update: settings,
        },
      },
    },

    select: {
      profile: {
        select: {
          userId: true,
          averageCycleLength: true,
          averagePeriodLength: true,
          trackingEnabled: true,
          notificationEnabled: true,
          timezone: true,
          updatedAt: true,
        },
      },
    },
  });

  return updatedUser.profile;
};

// ============================================
// 7. Update User Role and Active Status
// ============================================

const updateUserRoleStatusInDB = async (
  adminId: string,
  userId: string,
  payload: UpdateUserRoleStatus
) => {
  const { role, activeStatus } = payload;

  if (
    role === undefined &&
    activeStatus === undefined
  ) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      "Role or active status must be provided"
    );
  }

  return prisma.$transaction(
    async (tx) => {
      // Step 1: Find administrator
      const admin = await tx.user.findUnique({
        where: {
          id: adminId,
        },

        select: {
          id: true,
          role: true,
          activeStatus: true,
          isDeleted: true,
        },
      });

      if (!admin) {
        throw new AppError(
          httpStatus.UNAUTHORIZED,
          "Administrator not found"
        );
      }

      // Step 2: Check administrator account status
      if (
        admin.isDeleted ||
        admin.activeStatus !== ActiveStatus.ACTIVE
      ) {
        throw new AppError(
          httpStatus.FORBIDDEN,
          "Your account is not active"
        );
      }

      // Step 3: Check administrator permissions
      if (
        admin.role !== Role.ADMIN &&
        admin.role !== Role.SUPER_ADMIN
      ) {
        throw new AppError(
          httpStatus.FORBIDDEN,
          "You are not authorized"
        );
      }

      // Step 4: Prevent self-modification
      if (adminId === userId) {
        throw new AppError(
          httpStatus.FORBIDDEN,
          "You cannot change your own role or status"
        );
      }

      // Step 5: Find target user
      const targetUser = await tx.user.findUnique({
        where: {
          id: userId,
        },

        select: {
          id: true,
          role: true,
          activeStatus: true,
          isDeleted: true,
        },
      });

      if (!targetUser) {
        throw new AppError(
          httpStatus.NOT_FOUND,
          "User not found"
        );
      }

      // Step 6: Prevent modification of deleted users
      if (
        targetUser.isDeleted ||
        targetUser.activeStatus === ActiveStatus.DELETED
      ) {
        throw new AppError(
          httpStatus.FORBIDDEN,
          "Deleted user accounts cannot be modified"
        );
      }

      // Step 7: Protect Super Admin accounts
      if (targetUser.role === Role.SUPER_ADMIN) {
        throw new AppError(
          httpStatus.FORBIDDEN,
          "Super Admin accounts cannot be modified"
        );
      }

      // Step 8: Apply Admin-specific restrictions
      if (admin.role === Role.ADMIN) {
        if (targetUser.role === Role.ADMIN) {
          throw new AppError(
            httpStatus.FORBIDDEN,
            "Admin cannot modify another Admin"
          );
        }

        if (
          role === Role.ADMIN ||
          role === Role.SUPER_ADMIN
        ) {
          throw new AppError(
            httpStatus.FORBIDDEN,
            "Admin cannot assign administrative roles"
          );
        }
      }

      // Step 9: Handle deletion separately
      if (activeStatus === ActiveStatus.DELETED) {
        throw new AppError(
          httpStatus.BAD_REQUEST,
          "Please use the account deletion service"
        );
      }

      // Step 10: Verify Specialist requirements
      if (role === Role.SPECIALIST) {
        const specialist =
          await tx.specialist.findUnique({
            where: {
              userId,
            },

            select: {
              verificationStatus: true,
            },
          });

        if (
          !specialist ||
          specialist.verificationStatus !== "APPROVED"
        ) {
          throw new AppError(
            httpStatus.BAD_REQUEST,
            "A verified specialist profile is required"
          );
        }
      }

      // Step 11: Update role and active status
      const updatedUser = await tx.user.update({
        where: {
          id: userId,
        },

        data: {
          ...(role !== undefined && { role }),

          ...(activeStatus !== undefined && {
            activeStatus,
          }),
        },

        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          activeStatus: true,
          emailVerified: true,
          createdAt: true,
          updatedAt: true,

          profile: {
            select: {
              profilePhoto: true,
              bio: true,
            },
          },
        },
      });

      return updatedUser;
    },

    {
      isolationLevel: "Serializable",
    }
  );
};

const uploadProfileImage = async (buffer: Buffer, userId: string) => {
	
	const currentUser = await prisma.user.findUnique({
		where: {
			id: userId,
		},
		select: {
			imagePublicId: true,
			imageUrl: true,
      
		},
	});

	const cloudinaryResult = await new Promise<UploadApiResponse>((resolve, reject) => {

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
							return reject(new Error("No result returned from Cloudinary"));
						}

						resolve(result);
					},
				)
				.end(buffer);
		},
	);

	const updatedUser = await prisma.user.update({
		where: {
			id: userId,
		},

		data: {
			imageUrl: cloudinaryResult.secure_url,
			imagePublicId: cloudinaryResult.public_id,
		},

		omit: {
			password: true,
		},
	});

	if (currentUser?.imagePublicId && currentUser.imageUrl) {
		await cloudinary.uploader.destroy(currentUser.imagePublicId);
	}

	return updatedUser;
};

export const userService = {
  registerUserIntoDB,
  verifyUserEmail,
  getMyProfileFromDB,
  getAllUsersFromDB,
  updateMyProfileInDB,
  updateTrackingSettingsInDB,
  updateUserRoleStatusInDB,
  uploadProfileImage
};
