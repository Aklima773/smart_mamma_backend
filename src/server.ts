import app from "./app";
import "dotenv/config";
import { prisma } from "./lib/prisma";
import config from "./config";
import { redisClient } from "./lib/redis";
import { transporter } from "./lib/nodemailer";
import { seedSuperAdmin, seedTesterAdmin, seedTesterSpecialist } from "./utils/seed";
import { deleteUnverifiedSpecialists } from "./lib/corn";
import { startPeriodReminderCron } from "./modules/periodreminder/periodReminder.cron";

 const PORT = config.port

async function main(){

   
    try{
  await prisma.$connect();
  console.log("Connected to the database successfully");

  await redisClient.connect();

  await transporter.verify();

  await seedSuperAdmin();
		await seedTesterAdmin();
		await seedTesterSpecialist();

        await deleteUnverifiedSpecialists();
        await startPeriodReminderCron();


  console.log("Nodemailer connected successfully")
  console.log("Redis Connect Successfully")
        app.listen(PORT, ()=>{
            console.log(`Server is running on port ${PORT} `);
        })

    } catch (error){

        console.error("Error starting the server:", error);
        await prisma.$disconnect();
        process.exit(1);

    }
}

main();