import { UploadApiResponse } from "cloudinary";
import { cloudinary } from "../../lib/cloudinary";
import ejs from "ejs";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/AppError";
import { IApplyAsSpecialistPayload } from "./specialist.interface"
import httpStatus  from 'http-status';
import { Role } from "../../../prisma/src/generated/prisma";
import config from "../../config";
import { redisClient } from "../../lib/redis";
import path from "node:path";
import { transporter } from "../../lib/nodemailer";
import crypto from "crypto";

const applyAsSpecialist =async (payload: IApplyAsSpecialistPayload,
	resume: Express.Multer.File | null,
	additionalFiles: Express.Multer.File[],
)=>{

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

	const resumeUploadResult = await new Promise<UploadApiResponse >(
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
				.end(resume?.buffer);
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
								return reject(new Error("No result returned from Cloudinary"));
							}

							resolve(result);
						},
					)
					.end(file.buffer);
			});
		}),
	);

	console.log({ additionalFilesUploadResults });

	// const randomDoctorPassword = Math.random().toString(36).slice(-8);

	// const hashedPassword = await bcrypt.hash(
	// 	randomDoctorPassword,
	// 	Number(config.bcrypt_salt_rounds),
	// );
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

	const otpKey = `doctor-application-otp:${payload.user.email}`;
	const otpValue = crypto.randomInt(100000, 1000000).toString();

	if (config.node_env === "development")
		console.log(
			`[dev] Doctor application OTP for ${payload.user.email}: ${otpValue}`,
		);

	await redisClient.set(otpKey, otpValue, {
		expiration: {
			type: "EX",
			value: expirationSeconds,
		},
	});

	const tempatePath = path.join(
		process.cwd(),
		"src/templates/registration-user-otp.ejs",
	);

	const templateData = {
		name: payload.user.name,
		email: payload.user.email,
		otp: otpValue,
		expirationMinutes: expirationSeconds / 60,
	};

	const html = await ejs.renderFile(tempatePath, templateData);

	await transporter.sendMail({
		from: config.email_sender,
		to: payload.user.email,
		subject: "Doctor Application - Email Verification",
		html,
	});

	return specialistApplication;

}


export const SpecialistServices ={
      applyAsSpecialist
}