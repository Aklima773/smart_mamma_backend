import config from "../../config/index.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { jwtUtils } from "../../utils/jwt.js";
import { IForgotPasswordPayload, IGoogleLoginPayload, ILoginUser, IResetPasswordPayload } from "./auth.interfce.js"
import bcrypt from "bcryptjs";
import jwt, { JwtPayload, SignOptions } from "jsonwebtoken"
import  httpStatus  from 'http-status';
import { AuthProvider, Role } from "../../../prisma/src/generated/prisma/enums.js";
import { googleClient } from "../../lib/googleAuth.js";
import { TokenPayload } from "google-auth-library";
import { redisClient } from "../../lib/redis.js";
import crypto from "crypto"
import { ActiveStatus } from './../../../prisma/src/generated/prisma/enums.js';
import { transporter } from "../../lib/nodemailer.js";
import ejs from "ejs";
import path from "path";

const loginUser =async(payload : ILoginUser)=>{

    const {password}=payload;
    const email = payload.email.trim().toLowerCase();

    const user = await prisma.user.findUniqueOrThrow({
        where : {email}
    })

    if (!user) {
		
		throw new AppError(httpStatus.NOT_FOUND, "User Not Found");
	}


    if(user.activeStatus === "SUSPENDED"){
            throw new Error("Your account has been SUSPENDED. Please contact support ")
        }

  if (!user.password) {
    if (user.googleId) {
        throw new AppError(
            httpStatus.BAD_REQUEST,
            "User Already Has Account Registered With Google. Try To Login With Google."
        );
    }

    throw new AppError(
        httpStatus.BAD_REQUEST,
        "Password login is not available for this account."
    );
}

// 	console.log("Password type:", typeof password);
// console.log("Database password type:", typeof user.password);
// console.log("Database password is null:", user.password === null);
// console.log("Database password constructor:", user.password?.constructor?.name);

    const isPasswordMatched = await bcrypt.compare(password, user.password);

   if (!isPasswordMatched) {
		throw new AppError(httpStatus.UNAUTHORIZED, "Invalid credentials");
	}

    const jwtPayload ={
           id: user.id,
            name: user.name,
            email:user.email,
            role: user.role
    }



const accessToken = jwtUtils.createToken(
    jwtPayload,
    config.jwt_access_secret as string,
    config.jwt_access_expires_in as SignOptions
)

const refreshToken = jwtUtils.createToken(
    jwtPayload,
    config.jwt_refresh_secret as string,
    config.jwt_refresh_expires_in as SignOptions
)


        return {
            user,
            accessToken,
            refreshToken
        };


}

const  refreshToken =async(refreshToken : string)=>{

    const verifiedRefreshToken = jwtUtils.verifyToken(refreshToken, config.jwt_refresh_secret);

    if(!verifiedRefreshToken.success){
        throw new Error(verifiedRefreshToken.error)
    }

    const {id} = verifiedRefreshToken.data as JwtPayload;

    const user = await prisma.user.findUniqueOrThrow({
        where : {
            id
        }
    })

    if(user.activeStatus === "SUSPENDED"){
        throw new Error("User is SUSPENDED!")
    }

    const jwtPayload ={
        id: user.id,
        name: user.name,
        email: user.email,
        role : user.role
    }

    const accessToken = jwtUtils.createToken(
        jwtPayload,
        config.jwt_access_secret,
        config.jwt_access_expires_in as SignOptions
    );

    return {accessToken}
   


}

const googleLogin = async (payload: IGoogleLoginPayload) => {
	let googleIdTokenPayload: TokenPayload | null | undefined = null;

	// 1. Check Google Client ID configuration
	if (!config.google_client_id) {
		throw new AppError(
			httpStatus.INTERNAL_SERVER_ERROR,
			"Google Client ID is not configured",
		);
	}

	// 2. Verify Google ID Token
	try {
		const ticket = await googleClient.verifyIdToken({
			idToken: payload.idToken,
			audience: config.google_client_id,
		});

		googleIdTokenPayload = ticket.getPayload();
	} catch (error) {
		console.error("Google ID Token Verification Failed:", error);

		throw new AppError(
			httpStatus.UNAUTHORIZED,
			"Invalid Or Expired Google ID Token",
		);
	}

	// 3. Validate Google Payload
	if (!googleIdTokenPayload) {
		throw new AppError(
			httpStatus.UNAUTHORIZED,
			"Invalid Or Expired Google ID Token",
		);
	}

	if (!googleIdTokenPayload.email) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			"Google Email Not Found",
		);
	}

	if (!googleIdTokenPayload.name) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			"Google User Name Not Found",
		);
	}

	if (!googleIdTokenPayload.sub) {
		throw new AppError(
			httpStatus.UNAUTHORIZED,
			"Google User ID Not Found",
		);
	}

	if (googleIdTokenPayload.email_verified !== true) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"Google Email Is Not Verified",
		);
	}

	// 4. Normalize Google Email
	const googleEmail = googleIdTokenPayload.email.trim().toLowerCase();

	// 5. Find existing account by UNIQUE email only
	let user = await prisma.user.findUnique({
		where: {
			email: googleEmail,
		},
	});

	// 6. Existing account handling
	if (user) {
		// Only USER role can use Google user login
		if (!user.role) {
			throw new AppError(
				httpStatus.FORBIDDEN,
				"This account cannot use Google user login",
			);
		}

		// Check deleted account
		if (
			user.isDeleted ||
			user.activeStatus === ActiveStatus.DELETED
		) {
			throw new AppError(
				httpStatus.FORBIDDEN,
				"User Is Deleted",
			);
		}

		// Check suspended account
		if (user.activeStatus === ActiveStatus.SUSPENDED) {
			throw new AppError(
				httpStatus.FORBIDDEN,
				"User Is Blocked",
			);
		}

		// 7. Existing Google account
		if (user.googleId) {
			if (user.googleId !== googleIdTokenPayload.sub) {
				throw new AppError(
					httpStatus.CONFLICT,
					"This email is linked to another Google account",
				);
			}

			// Same Google account: login continues.
		}

		// 8. Existing credential account: link Google
		else if (user.authProvider === AuthProvider.CREDENTIAL) {
			if (!user.emailVerified) {
				throw new AppError(
					httpStatus.FORBIDDEN,
					"Email Not Verified",
				);
			}

			user = await prisma.user.update({
				where: {
					id: user.id,
				},
				data: {
					googleId: googleIdTokenPayload.sub,
				},
			});
		} else {
			throw new AppError(
				httpStatus.CONFLICT,
				"Account already exists with another authentication provider",
			);
		}
	}

	// 9. New Google registration
	else {
		user = await prisma.user.create({
			data: {
				name: googleIdTokenPayload.name,
				email: googleEmail,
				role: Role.USER,
				googleId: googleIdTokenPayload.sub,
				authProvider: AuthProvider.GOOGLE,
				emailVerified: true,
			},
		});

		// 10. Send welcome email to newly registered user
		try {
			const templatePath = path.join(
				process.cwd(),
				"src/templates/user-welcome-email.ejs",
			);

			const html = await ejs.renderFile(templatePath, {
				name: user.name,
			});

			await transporter.sendMail({
				from: config.email_sender,
				to: user.email,
				subject: "Welcome To Smart Mamma System",
				html,
			});
		} catch (error) {
			// Email failure should not invalidate successful registration.
			console.error("Google Welcome Email Failed:", error);
		}
	}

	// 11. Final account validation
	if (!user) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"User Not Found",
		);
	}

	if (user.activeStatus === ActiveStatus.SUSPENDED) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"User Is Blocked",
		);
	}

	if (
		user.isDeleted ||
		user.activeStatus === ActiveStatus.DELETED
	) {
		throw new AppError(
			httpStatus.FORBIDDEN,
			"User Is Deleted",
		);
	}

	// 12. Generate JWT payload
	const jwtPayload = {
		id: user.id,
		name: user.name,
		email: user.email,
		role: user.role,
	};

	// 13. Generate access token
	const accessToken = jwtUtils.createToken(
		jwtPayload,
		config.jwt_access_secret,
		config.jwt_access_expires_in as SignOptions,
	);

	// 14. Generate refresh token
	const refreshToken = jwtUtils.createToken(
		jwtPayload,
		config.jwt_refresh_secret,
		config.jwt_refresh_expires_in as SignOptions,
	);

	return {
		accessToken,
		refreshToken,
	};
};


const forgotPassword = async (payload: IForgotPasswordPayload) => {
	const { email } = payload;

	const isUserExist = await prisma.user.findUnique({
		where: {
			email,
		},
	});

	if (!isUserExist) {
		throw new AppError(httpStatus.NOT_FOUND, "User Does Not Exist!");
	}

	if (isUserExist.activeStatus === "SUSPENDED") {
		throw new AppError(httpStatus.FORBIDDEN, "User is Blocked");
	}

	if (!isUserExist.emailVerified) {
		throw new AppError(httpStatus.FORBIDDEN, "User Not Verified");
	}

	if (isUserExist.isDeleted || isUserExist.activeStatus === "DELETED") {
		throw new AppError(httpStatus.FORBIDDEN, "User is Deleted");
	}

	if (isUserExist.googleId && isUserExist.authProvider === "GOOGLE") {
		throw new AppError(httpStatus.BAD_REQUEST, "User Has Account With Google");
	}

	const otp = crypto.randomInt(100000, 1000000).toString();

	if (config.node_env === "development")
		console.log(`[dev] Forgot-password OTP for ${email}: ${otp}`);

	const key = `forgot-password-otp:${isUserExist.email}`;

	const expirationSeconds = 5 * 60;

	await redisClient.set(key, otp, {
		expiration: {
			type: "EX",
			value: expirationSeconds,
		},
	});

	const tempatePath = path.join(
		process.cwd(),
		"src/templates/forgot-password.ejs",
	);

	const templateData = {
		name: isUserExist.name,
		otp,
		expirationMinutes: expirationSeconds / 60,
	};

	const html = await ejs.renderFile(tempatePath, templateData);

	await transporter.sendMail({
		from: config.email_sender,
		to: isUserExist.email,
		subject: "Forgtot Password",
		// text: `Your OTP is ${otp}`
		html
	})



};



const resetPassword= async(payload:IResetPasswordPayload)=>{
const { email, otp, newPassword } = payload;

	const isUserExist = await prisma.user.findUnique({
		where: {
			email,
		},
	});

	if (!isUserExist) {
		throw new AppError(httpStatus.NOT_FOUND, "User Does Not Exist!");
	}

	if (isUserExist.activeStatus === "SUSPENDED") {
		throw new AppError(httpStatus.FORBIDDEN, "User is SUSPENDED");
	}

	if (!isUserExist.emailVerified) {
		throw new AppError(httpStatus.FORBIDDEN, "User Not Verified");
	}

	if (isUserExist.isDeleted || isUserExist.activeStatus === "DELETED") {
		throw new AppError(httpStatus.FORBIDDEN, "User is Deleted");
	}

	if (isUserExist.googleId && isUserExist.authProvider === "GOOGLE") {
		throw new AppError(httpStatus.BAD_REQUEST, "User Has Account With Google");
	}

	const key = `forgot-password-otp:${isUserExist.email}`;

	const redisOtp = await redisClient.get(key);

	if (!redisOtp) {
		throw new AppError(httpStatus.BAD_REQUEST, "Invalid OTP");
	}

	if (redisOtp !== otp) {
		throw new AppError(httpStatus.BAD_REQUEST, "OTP Does Not Match");
	}

	const hashedNewPassword = await bcrypt.hash(
		newPassword,
		Number(config.bcrypt_salt_rounds),
	);

	await prisma.user.update({
		where: {
			email: isUserExist.email,
		},
		data: {
			password: hashedNewPassword,
		},
	});

	await redisClient.del([key]);

	const tempatePath = path.join(
		process.cwd(),
		"src/templates/reset-password-success.ejs",
	);

	const templateData = {
		name: isUserExist.name,
	};

	const html = await ejs.renderFile(tempatePath, templateData);

	await transporter.sendMail({
		from: config.email_sender,
		to: isUserExist.email,
		subject: "Password Changed",
		// text: `Your OTP is ${otp}`

		// html: `<h1>Your Password Is Changed</h1>`
		html
		
	})
}


export const authService ={
    loginUser,
    refreshToken,
    googleLogin,
	forgotPassword,
	resetPassword
}