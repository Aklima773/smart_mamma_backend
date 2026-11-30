import express, { Application, NextFunction, Request, Response } from "express";
import cookieParser from "cookie-parser" 
import config from "./config";
import cors from "cors";
import { authRoutes } from "./modules/auth/auth.routes";
import { notFound } from "./middlewares/notFound";
import  httpStatus from 'http-status';
import { globalErrorHandler } from "./middlewares/globalErrorHandler";
import { userRoutes } from "./modules/users/user.route";
import { redisClient } from "./lib/redis";
import { property } from "zod";
import crypto from "crypto"



const app : Application = express();

app.use(cors({
    origin : config.app_url,
    credentials: true,
}))


const endpointSecret = config.stripe_webhook_secret



app.use(express.json());
app.use(express.urlencoded({extended : true}));
app.use(cookieParser())

app.get("/",async (req:Request, res:Response)=>{
    res.send("Welcome to Smart Mamma!");

});


app.get("/test", async (req: Request, res: Response, next: NextFunction) => {
    try {

        const otp = crypto.randomInt(100000,1000000)
        
        // await redisClient.set(
        //     "forget-password-otp:patient1@gmail.com",
        //     "123456",
        //     {
        //         expiration: {
        //             type: "EX",
        //             value: 60
        //         }
        //     }
        // );

        res.status(200).json({
            success: true,
            message: "OTP stored successfully",
            data: otp
        });

    } catch (error) {
        console.log(error);
        next(error);
    }
});

app.use("/api/users", userRoutes)
app.use("/api/auth", authRoutes)

app.use(notFound)

app.use(globalErrorHandler)
export default app;