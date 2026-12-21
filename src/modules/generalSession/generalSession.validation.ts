import { z } from "zod";

export const createSessionValidation = z.object({
  title: z.string().min(5, "Title minimum 5 chars"),
  description: z.string().optional(),
  importantPoints: z.array(z.string()).default([]),
  category: z.enum([
    "PREGNANCY",
    "POSTPARTUM",
    "BABY_CARE",
    "NUTRITION",
    "FITNESS",
    "MENTAL_HEALTH",
    "GENERAL",
    "PCOD",
    "THYROID"
  ]),
  autoCreateCoupon: z.boolean().optional().default(true),
  couponMaxRedemptions: z.number().optional().default(100),
  couponExpiresAt: z.string().optional(),
  couponAllowedEmail: z.string().email().optional(),
  customCouponCode: z.string().optional(),
});