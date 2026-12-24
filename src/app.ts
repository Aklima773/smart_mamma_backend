import express, { Application, NextFunction, Request, Response } from "express";
import cookieParser from "cookie-parser" 
import config from "./config";
import cors from "cors";
import { authRoutes } from "./modules/auth/auth.routes";
import { notFound } from "./middlewares/notFound";
import  httpStatus from 'http-status';
import { globalErrorHandler } from "./middlewares/globalErrorHandler";
import { userRoutes } from "./modules/users/user.route";
import getBkashIdToken from "./lib/bkash";
import { SpecialistRoutes } from "./modules/specialist/specialist.route";
import { appointementRoutes } from "./modules/appointment/appointment.route";
import { PaymentRoutes } from "./modules/payment/payment.route";
import { ScheduleRoutes } from "./modules/schedule/schedule.route";
import { GeneralSessionRoutes } from "./modules/generalSession/generalSession.route";
import { sessionCommentRoutes } from "./modules/sessinComment/sessionComment.route";
import { periodTrackerRoutes } from "./modules/periodTracker/periodTracker.route";
import { cycleIntelligenceRoutes } from "./modules/cycleintelligence/cycleintelligence.route";
import { periodReminderRoutes } from "./modules/periodreminder/periodReminder.route";
import { periodReportRoutes } from "./modules/periodReport/periodReport.route";
import { PrescriptionRoutes } from "./modules/prescription/prescription.route";









const app : Application = express();

app.use(cors({
    origin : config.app_url,
    credentials: true,
}))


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
			message: "Welcome to PH Healthcare System Backend",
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