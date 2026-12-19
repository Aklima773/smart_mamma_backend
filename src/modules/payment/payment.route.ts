import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { Role } from "../../../prisma/src/generated/prisma/enums";
import { PaymentController } from "./payment.controller";


const router = Router();

router.get("/my-payments", auth(Role.USER), PaymentController.getMyPayments);

router.get(
	"/all-payments",
	// auth(Role.ADMIN, Role.SUPER_ADMIN),
	PaymentController.getAllPayments,
);

router.get(
	"/:paymentId",
	auth(Role.USER, Role.ADMIN, Role.SUPER_ADMIN),
	PaymentController.getSinglePayment,
);

export const PaymentRoutes = router;
