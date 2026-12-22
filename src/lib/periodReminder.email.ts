


// const transporter = nodemailer.createTransport({
//   host: process.env.SMTP_HOST,
//   port: Number(process.env.SMTP_PORT || 587),
//   secure: process.env.SMTP_SECURE === "true",
//   auth: {
//     user: process.env.SMTP_USER,
//     pass: process.env.SMTP_PASS,
//   },
// });

import { transporter } from "./nodemailer";

interface IPeriodReminderEmail {
  email: string;
  title: string;
  message: string;
}

export const sendPeriodReminderEmail = async (
  payload: IPeriodReminderEmail
) => {
  const frontendUrl =
    process.env.APP_UR || "http://localhost:3000";

  const trackerUrl = `${frontendUrl}/period-tracker`;

  await transporter.sendMail({
    from: process.env.EMAIL_SENDER,
    to: payload.email,

    // Keep the subject privacy-safe.
    subject: "A reminder from SmartMamma",

    html: `
      <!DOCTYPE html>
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6;">
          <div style="max-width: 600px; margin: auto; padding: 24px;">
            <h2>SmartMamma</h2>

            <h3>${payload.title}</h3>

            <p>${payload.message}</p>

            <a
              href="${trackerUrl}"
              style="
                display: inline-block;
                padding: 12px 20px;
                background: #e94b78;
                color: white;
                text-decoration: none;
                border-radius: 6px;
              "
            >
              Open My Tracker
            </a>

            <p style="margin-top: 24px; color: #777;">
              You can change your reminder preferences
              in your SmartMamma account.
            </p>
          </div>
        </body>
      </html>
    `,
  });
};
