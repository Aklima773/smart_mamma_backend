export interface CreateSessionPayload {
  title: string;
  description: string;
  thumbnail?: string;
  meetingUrl: string;
  startsAt: string;
  endsAt: string;
  isPremium?: boolean;
}

export type UpdateSessionPayload =
  Partial<CreateSessionPayload>;
