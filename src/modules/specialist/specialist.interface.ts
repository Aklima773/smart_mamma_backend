import { SpecialistType } from "../../../prisma/src/generated/prisma/enums";

export interface CreateSpecialistPayload {
  type: SpecialistType;
  designation: string;
  specialization: string;
  qualification: string;
  experienceYears: number;
  registrationNumber?: string;
  workplace?: string;
  bio?: string;
}
