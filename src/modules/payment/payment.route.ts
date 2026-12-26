import { Router } from "express";
import { auth } from "../../middlewares/auth.js";
import { Role } from "../../../prisma/src/generated/prisma/enums.js";
import { PaymentController } from "./payment.controller.js";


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
