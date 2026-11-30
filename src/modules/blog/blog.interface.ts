export interface CreatePostPayload {
  title: string;
  categoryId: string;
  content: string;
  coverImage?: string;
  excerpt?: string;
}

export type UpdatePostPayload =
  Partial<CreatePostPayload>;

export interface ReviewPostPayload {
  decision: "APPROVE" | "REJECT";
  rejectionReason?: string;
}
