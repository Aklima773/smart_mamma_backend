import express, { Application, NextFunction, Request, Response } from "express";
import cookieParser from "cookie-parser" 
import config from "./config/index.js";
import cors from "cors";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { notFound } from "./middlewares/notFound.js";
import  httpStatus from 'http-status';
import { globalErrorHandler } from "./middlewares/globalErrorHandler.js";
import { userRoutes } from "./modules/users/user.route.js";
import getBkashIdToken from "./lib/bkash.js";
import { SpecialistRoutes } from "./modules/specialist/specialist.route.js";
import { appointementRoutes } from "./modules/appointment/appointment.route.js";
import { PaymentRoutes } from "./modules/payment/payment.route.js";
import { ScheduleRoutes } from "./modules/schedule/schedule.route.js";
import { GeneralSessionRoutes } from "./modules/generalSession/generalSession.route.js";
import { sessionCommentRoutes } from "./modules/sessinComment/sessionComment.route.js";
import { periodTrackerRoutes } from "./modules/periodTracker/periodTracker.route.js";
import { cycleIntelligenceRoutes } from "./modules/cycleintelligence/cycleintelligence.route.js";
import { periodReminderRoutes } from "./modules/periodreminder/periodReminder.route.js";
import { periodReportRoutes } from "./modules/periodReport/periodReport.route.js";
import { PrescriptionRoutes } from "./modules/prescription/prescription.route.js";









const app : Application = express();

const allowedOrigins = [
  "http://localhost:3000",
  "https://smartmammafrontend.vercel.app",
  "https://smart-mamma-backend-sgs8.onrender.com",
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

// const endpointSecret = config.stripe_webhook_secret


app.use(express.json());
app.use(express.urlencoded({extended : true}));
app.use(cookieParser())

app.get("/",async (req:Request, res:Response)=>{
    res.send("Welcome to Smart Mamma!");

});


app.get("/test", async (req: Request, res: Response, next: NextFunction) => {
	try {
		const grantIdTokenResult = await getBkashIdToken();

		console.log(grantIdTokenResult);

		res.status(httpStatus.OK).json({
			success: true,
			message: "Welcome to Smart Mamma Backend",
			data: null,
		});
	} catch (error) {
		console.log(error);
		next(error);
	}
});

app.use("/api/users", userRoutes)
app.use("/api/auth", authRoutes)
app.use("/api/v1/appointment", appointementRoutes)
app.use("/api/v1/specialist", SpecialistRoutes)
app.use("/api/schedule", ScheduleRoutes)
app.use("/api/payments", PaymentRoutes)
app.use("/api/prescription", PrescriptionRoutes)
app.use("/api/session", GeneralSessionRoutes)
app.use("/api/comments", sessionCommentRoutes)
app.use("/api/period-tracker",periodTrackerRoutes);
app.use("/api/period-tracker",cycleIntelligenceRoutes);
app.use("/api/period-tracker",periodReminderRoutes);
// 11. Generate period tracking PDF report
app.use("/api/period-tracker/reports",periodReportRoutes);

app.use(notFound)

app.use(globalErrorHandler)
export default app;