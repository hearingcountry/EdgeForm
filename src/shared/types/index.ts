export * from "../schemas/auth.schema";
export * from "../schemas/form.schema";
export * from "../schemas/submission.schema";
export * from "../schemas/automation.schema";
export * from "../schemas/logic-engine";
export * from "../schemas/ai.schema";

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
    requestId?: string;
  };
}
