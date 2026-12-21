export interface ICreateGeneralSessionPayload {
  title: string;
  description?: string;
  importantPoints: string[];
  category: GeneralSessionCategory;
  // coupon auto-create during session creation
  autoCreateCoupon?: boolean;
  couponMaxRedemptions?: number;
  couponExpiresAt?: string; // ISO date string
  couponAllowedEmail?: string;
  customCouponCode?: string;
}

export interface IUpdateGeneralSessionPayload {
  title?: string;
  description?: string;
  importantPoints?: string[];
  category?: GeneralSessionCategory;
}

export interface ISessionFilter {
  category?: GeneralSessionCategory;
  search?: string;
  page?: number;
  limit?: number;
}