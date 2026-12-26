import { UploadApiResponse } from "cloudinary";
import httpStatus from "http-status";
import PDFDocument from "pdfkit";

import config from "../../config/index.js";
import { cloudinary } from "../../lib/cloudinary.js";
import { transporter } from "../../lib/nodemailer.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { RequestUser } from "../../middlewares/auth.js";
import { AppointmentStatus, Role } from "../../../prisma/src/generated/prisma/enums.js";
import { ICreatePrescriptionPayload } from "./prescription.interface.js";

const createPrescription = async (
	payload: ICreatePrescriptionPayload,
	user: RequestUser,
) => {
	const specialist = await prisma.specialist.findUnique({
		where: { userId: user.id },
	});

	if (!specialist) {
		throw new AppError(httpStatus.NOT_FOUND, "Doctor Profile Not Found");
	}

	const appointment = await prisma.appointment.findUnique({
		where: { id: payload.appointmentId, specialistId: specialist.id },
		include: { user: true },
	});

	if (!appointment) {
		throw new AppError(httpStatus.NOT_FOUND, "Appointment Not Found");
	}

	if (appointment.status !== AppointmentStatus.COMPLETED) {
		throw new AppError(
			httpStatus.BAD_REQUEST,
			"Prescription Can Only Be Written For A Completed Appointment",
		);
	}

	if (appointment.prescriptionUrl) {
		throw new AppError(
			httpStatus.CONFLICT,
			"A Prescription Already Exists For This Appointment",
		);
	}

	const pdfDocument = new PDFDocument({ margin: 50 });

	const pdfChunks: Buffer[] = [];

	pdfDocument.on("data", (chunk: Buffer) => {
		pdfChunks.push(chunk);
	});

	const pdfReadyPromise = new Promise<Buffer>((resolve) => {
		pdfDocument.on("end", () => {
			resolve(Buffer.concat(pdfChunks));
		});
	});

	//pdf contents

	pdfDocument.fontSize(20).text("PH Healthcare System", { align: "center" });
	pdfDocument.fontSize(14).text("Prescription", { align: "center" });
	pdfDocument.moveDown(2);

	pdfDocument.fontSize(12).text(`Patient Name: ${appointment.user.name}`);
	pdfDocument.text(`Doctor Name: ${specialist.name}`);
	pdfDocument.text(`Specialization: ${specialist.specialization}`);
	pdfDocument.text(`Date: ${new Date().toDateString()}`);
	pdfDocument.moveDown();

	pdfDocument.fontSize(14).text("Findings");
	pdfDocument.fontSize(12).text(payload.findings);
	pdfDocument.moveDown();

	pdfDocument.fontSize(14).text("Medicines");
	pdfDocument.moveDown(0.5);

	let index = 1;

   for (const medicine of payload.medicines) {

    pdfDocument.fontSize(12).text(`${index}. ${medicine.name}`);

    pdfDocument.text(`Dosage: ${medicine.dosage}`);

    pdfDocument.text(`Duration: ${medicine.duration}`);

    if (medicine.instructions) {

        pdfDocument.text(`   Instructions: ${medicine.instructions}`);

    }

    pdfDocument.moveDown(0.5);
    index++;
}

	pdfDocument.end();

	const pdfBuffer = await pdfReadyPromise;

	const uploadResult = await new Promise<UploadApiResponse>(
		(resolve, reject) => {
			cloudinary.uploader
				.upload_stream(
					{ resource_type: "raw", format: "pdf" },
					(error, result) => {
						if (error) {
							return reject(error);
						}

						if (!result) {
							return reject(
								new AppError(
									httpStatus.INTERNAL_SERVER_ERROR,
									"No Result Returned From Cloudinary",
								),
							);
						}

						resolve(result);
					},
				)
				.end(pdfBuffer);
		},
	);

	const updatedAppointment = await prisma.appointment.update({
		where: { id: appointment.id },
		data: {
			prescriptionUrl: uploadResult.secure_url,
			prescriptionPublicId: uploadResult.public_id,
		},
	});

	await transporter.sendMail({
		from: config.email_sender,
		to: appointment.user.email,
		subject: "Your Prescription - Smart Mamma System",
		text: "Please find your prescription attached.",
		attachments: [
			{
				filename: "prescription.pdf",
				content: pdfBuffer,
			},
		],
	});

	return updatedAppointment;
};

const getSinglePrescription = async (
	appointmentId: string,
	user: RequestUser,
) => {
	const appointment = await prisma.appointment.findUnique({
		where: { id: appointmentId },
		include: {
			user: { select: { id: true, name: true } },
			specialist: { select: { id: true, name: true, userId: true } },
		},
	});

	if (!appointment) {
		throw new AppError(httpStatus.NOT_FOUND, "Appointment Not Found");
	}

	if (user.role === Role.USER) {
		if (appointment.user.id !== user.id) {
			throw new AppError(
				httpStatus.FORBIDDEN,
				"You Are Not Allowed To View This Appointment",
			);
		}
	}
	if (user.role === Role.SPECIALIST) {
		if (appointment.specialist.userId !== user.id) {
			throw new AppError(
				httpStatus.FORBIDDEN,
				"You Are Not Allowed To View This Appointment",
			);
		}
	}

	if (!appointment.prescriptionUrl) {
		throw new AppError(
			httpStatus.NOT_FOUND,
			"No Prescription Has Been Written Yet",
		);
	}

	return {
		appointment,
		prescription: appointment.prescriptionUrl,
	};
};

export const PrescriptionServices = {
	createPrescription,
	getSinglePrescription,
};
