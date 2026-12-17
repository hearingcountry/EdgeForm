export * from "../schemas/auth.schema";
export * from "../schemas/form.schema";
export * from "../schemas/submission.schema";

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
    requestId?: string;
  };
}
