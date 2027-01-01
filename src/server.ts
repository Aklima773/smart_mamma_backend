import app from "./app.js";
import { prisma } from "./lib/prisma.js";
import config from "./config/index.js";
import { redisClient } from "./lib/redis.js";
import { transporter } from "./lib/nodemailer.js";
import { seedSuperAdmin, seedTesterAdmin, seedTesterSpecialist } from "./utils/seed.js";
import { deleteUnverifiedSpecialists, scheduleDeleteUnverifiedSpecialists } from "./lib/corn.js";
import { startPeriodReminderCron } from "./modules/periodreminder/periodReminder.cron.js";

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

        await scheduleDeleteUnverifiedSpecialists();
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