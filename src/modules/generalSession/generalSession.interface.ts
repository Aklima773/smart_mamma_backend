export interface ICreateGeneralSessionPayload {
  title: string;
  description?: string;
  importantPoints: string[];
  category: string;
  autoCreateCoupon?: boolean;
  couponMaxRedemptions?: number;
  couponExpiresAt?: string; 
  couponAllowedEmail?: string;
  customCouponCode?: string;
}

export interface IUpdateGeneralSessionPayload {
  title?: string;
  description?: string;
  importantPoints?: string[];
  category?: string;
}

export interface ISessionFilter {
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}