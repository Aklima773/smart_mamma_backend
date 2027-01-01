import dotenv from "dotenv";
import path from "path";


dotenv.config({path: path.join(process.cwd(),  ".env")});

export default{
    node_env: process.env.NODE_ENV,
    port: process.env.PORT,
    app_url: process.env.APP_URL,
    database_url: process.env.DATABASE_URL,
    bcrypt_salt_rounds: process.env.BCRYPT_SALT_ROUNDS,
    jwt_access_secret: process.env.JWT_ACCESS_SECRET!,
    jwt_refresh_secret : process.env.JWT_REFRESH_SECRET!,
    jwt_access_expires_in : process.env.JWT_ACCESS_EXPIRES_IN!,
    jwt_refresh_expires_in : process.env.JWT_REFRESH_EXPIRES_IN!,
    stripe_product_price_id: process.env.STRIPE_PRODUCT_PRICE_ID!,
    stripe_secret_key: process.env.STRIPE_SECRET_KEY,
    stripe_webhook_secret: process.env.STRIPE_WEBHOOK_SECRET!,
    google_client_id:process.env.GOOGLE_CLIENT_ID,
    redis_user:process.env.REDIS_USER,
    redis_password:process.env.REDIS_PASSWORD,
    redis_host:process.env.REDIS_HOST,
    redis_port:process.env.REDIS_PORT,

    smtp_user: process.env.SMTP_USER!,
    email_sender: process.env.EMAIL_SENDER!,
    smtp_password: process.env.SMTP_PASSWORD!,

    cloudinary_cloud_name: process.env.CLOUDINARY_CLOUD_NAME!,
    cloudinary_api_secret:process.env.CLOUDINARY_API_SECRET!,
    cloudinary_api_key: process.env.CLOUDINARY_API_KEY!,

bkash_base_url:process.env.BKASH_BASE_URL!,
bkash_username:process.env.BKASH_USERNAME!,
bkash_password:process.env.BKASH_PASSWORD!,
bkash_app_key:process.env.BKASH_APP_KEY!,
bkash_app_secret:process.env.BKASH_APP_SECRET!,
bkash_callback_url:process.env.BKASH_CALLBACK_URL!,

admin_name:process.env.ADMIN_NAME!,
admin_email:process.env.ADMIN_EMAIL!,
admin_password:process.env.ADMIN_PASSWORD!,

specialist_name:process.env.SPECIALIST_NAME!,
specialist_email:process.env.SPECIALIST_EMAIL!,
specialist_password:process.env.SPECIALIST_PASSWORD!,



super_admin_name:process.env.SUPER_ADMIN_NAME!,
super_admin_email:process.env.SUPER_ADMIN_EMAIL!,
super_admin_password:process.env.SUPER_ADMIN_PASSWORD!,
}