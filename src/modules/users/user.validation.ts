import { ActiveStatus, Role } from "../../../prisma/src/generated/prisma/enums.js";
import {z} from "zod"


const updateUserRoleStatus = z.object({

    params: z.object({
        id: z.string().uuid()
    }),

    body: z.object({

        role: z.nativeEnum(Role).optional(),

        activeStatus: z.nativeEnum(
            ActiveStatus
        ).optional()

    }).strict().refine(
        (data) =>
            data.role !== undefined ||
            data.activeStatus !== undefined,
        {
            message:
                "Provide role or activeStatus to update"
        }
    )

});
const UserEmailVerifyZodSchema = z.object({
	email: z.email("Not email!!"),
	otp: z.string().length(6),
});
export const userValidation = {
    updateUserRoleStatus,
    UserEmailVerifyZodSchema
};