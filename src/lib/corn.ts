
import { prisma } from "./prisma.js";
import { Role, SpecialistVerificationStatus } from "../../prisma/src/generated/prisma/enums.js";
import corn from "node-cron";


export const deleteUnverifiedSpecialists = async () => {
	corn.schedule("*/10 * * * *", async () => {
		try {
			const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
			const deletedSpecialist = await prisma.user.deleteMany({
				where: {
					role: Role.SPECIALIST,
					emailVerified: false,
					createdAt: { lt: oneHourAgo },
					specialist: {
						verificationStatus: SpecialistVerificationStatus.PENDING,
					},
				},
			});

			if (deletedSpecialist.count > 0) {
				console.log(`
                Cron: Deleted ${deletedSpecialist.count} unverified email Specialist applications older than 1 hour
                `);
			}
		} catch (error) {
			console.log(
				"Cron: Failed to delete unverified Specialist applications",
				error,
			);
		}

		console.log("Unverified Specialist Delete cron schedule (every 10 minutes)");
	});
};

// export const reindexDoctorEmbeddings = async () => {
// 	cron.schedule("0 3 * * *", async () => {
// 		try {
// 			const count = await reindexAllSpecialist();
// 			console.log(`Cron: re-index ${count} Specialist for the chatbot`);
// 		} catch (error) {
// 			console.error("Cron: failed to re-index Specialist for the chatbot");
// 		}
// 	});
// };
