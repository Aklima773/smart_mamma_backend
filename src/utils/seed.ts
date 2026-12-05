import bcrypt from "bcryptjs";
import httpStatus from "http-status";

import config from "../config";
import { prisma } from "../lib/prisma";
import { AppError } from "./AppError";
import { Role, SpecialistVerificationStatus } from "../../prisma/src/generated/prisma/enums";

export const seedSuperAdmin = async () => {
	try {
		const isSuperAdminExist = await prisma.user.findFirst({
			where: {
				role: Role.SUPER_ADMIN,
			},
		});

		if (isSuperAdminExist) {
			console.log("Super Admin Already Exists!");
			return;
		}

		const name = config.super_admin_name;
		const email = config.super_admin_email;
		const password = config.super_admin_password;

		if (!name || !email || !password) {
			throw new AppError(
				httpStatus.INTERNAL_SERVER_ERROR,
				"Super Admin Name , Email, Password Missing In Env File!!!",
			);
		}

		const hashedPassword = await bcrypt.hash(
			password,
			Number(config.bcrypt_salt_rounds),
		);

		const superAdmin = await prisma.user.create({
			data: {
				name,
				email,
				password: hashedPassword,
				role: Role.SUPER_ADMIN,
				needPasswordChange: false,
				emailVerified: true,
			},
		});

		console.log("Super Admin Created : ", superAdmin);
	} catch (error) {
		console.log("Error Seeding Super Admin : ", error);

		await prisma.user.delete({
			where: {
				email: config.super_admin_email,
			},
		});
	}
};

//create tester admin

export const seedTesterAdmin = async () => {
	try {
		const isTesterAdminExist = await prisma.user.findUnique({
			where: {
				email: config.admin_email,
			},
		});

		if (isTesterAdminExist) {
			console.log("Tester Admin Already Exists!");
			return;
		}

		const name = config.admin_name;
		const email = config.admin_email;
		const password = config.admin_password;

		if (!name || !email || !password) {
			throw new AppError(
				httpStatus.INTERNAL_SERVER_ERROR,
				"Tester Admin Name , Email, Password Missing In Env File!!!",
			);
		}

		const hashedPassword = await bcrypt.hash(
			password,
			Number(config.bcrypt_salt_rounds),
		);

		const testerAdmin = await prisma.user.create({
			data: {
				name,
				email,
				password: hashedPassword,
				role: Role.ADMIN,
				needPasswordChange: false,
				emailVerified: true,
			},
		});

		console.log("Tester Admin Created : ", testerAdmin);
	} catch (error) {
		console.log("Error Seeding Tester Admin : ", error);

		await prisma.user.delete({
			where: {
				email: config.admin_email,
			},
		});
	}
};

// create tester doctor

export const seedTesterSpecialist = async () => {
	try {
		const isTesterSpecialistExist = await prisma.user.findUnique({
			where: {
				email: config.specialist_email,
			},
		});

		if (isTesterSpecialistExist) {
			console.log("Tester Specialist Already Exists!");
			return;
		}

		const name = config.specialist_name;
		const email = config.specialist_email;
		const password = config.specialist_password;

		if (!name || !email || !password) {
			throw new AppError(
				httpStatus.INTERNAL_SERVER_ERROR,
				"Tester Specialist Name , Email, Password Missing In Env File!!!",
			);
		}

		const hashedPassword = await bcrypt.hash(
			password,
			Number(config.bcrypt_salt_rounds),
		);

		const testerSpecialist = await prisma.user.create({
			data: {
				name,
				email,
				password: hashedPassword,
				role: Role.SPECIALIST,
				needPasswordChange: false,
				emailVerified: true,
				specialist: {
					create: {
						email,
						name,
						experienceYears: 5,
						licenseNumber: "BMDC0000",
						qualifications: "MBBS",
						specialization: "Neurology",
						verificationStatus: SpecialistVerificationStatus.APPROVED,
					},
				},
			},
		});

		console.log("Tester Specialist Created : ", testerSpecialist);
	} catch (error) {
		console.log("Error Seeding Tester Specialist : ", error);

		await prisma.user.delete({
			where: {
				email: config.specialist_email,
			},
		});
	}
};
