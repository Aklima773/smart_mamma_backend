import {
  ActiveStatus,
  Role,
} from "../../../prisma/src/generated/prisma/enums.js";

export interface ProfilePayload {
  profilePhoto?: string | null;
  bio?: string | null;
  address?: string | null;
  phone?: string | null;
  dateOfBirth?: string | null;
  timezone?: string;
}

// Registration
export interface RegisterUserPayload {
  name: string;
  email: string;
  password: string;
  profile?: ProfilePayload;
}

// Email verification
export interface IVerifyEmailPayload {
  email: string;
  otp: string;
}

// Update personal information
export interface UpdateUserPayload extends ProfilePayload {
  name?: string;
}

// Admin: Update role and account status
export interface UpdateUserRoleStatus {
  role?: Role;
  activeStatus?: ActiveStatus;
}

// Update period tracking settings
export interface UpdateTrackingSettingsPayload {
  averageCycleLength?: number;
  averagePeriodLength?: number;
  trackingEnabled?: boolean;
  notificationEnabled?: boolean;
}