import { SpecialistVerificationStatus } from "../../../prisma/src/generated/prisma/enums.js";


export interface IApplyAsSpecialistPayload {
	user: {
		name: string;
		email: string;
	};
	specialist: {
		address?: string;
		specialization: string;
		licenseNumber: string;
		qualifications: string;
		experienceYears: number;
		bio?: string;
		consultationFee?: number;
		contactNumber?: string;
	};
}

export interface IVerifySpecialistEmailPayload {
	email: string;
	otp: string;
}

export interface IApproveSpecialistPayload {
	specialistId: string;
	verificationStatus: SpecialistVerificationStatus;
	rejectionReason: string;
}

export interface IUpdateSpecialistProfilePayload {
	address?: string;
	bio?: string;
	consultationFee?: number;
	contactNumber?: string;
}
