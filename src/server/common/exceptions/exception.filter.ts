import type { ErrorHandler } from "hono";
import type { AppEnv } from "../types/app-env";
import { HttpException } from "./http.exception";
import { logError } from "../utils/logger.util";

export const exceptionFilter: ErrorHandler<AppEnv> = (err, c) => {
  const requestId = c.get("requestId") ?? crypto.randomUUID();

  if (err instanceof HttpException) {
    return c.json(
      {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
          requestId,
        },
      },
      err.status
    );
  }

  logError("unhandled_exception", {
    requestId,
    method: c.req.method,
    path: c.req.path,
    error: err instanceof Error ? err.message : String(err),
  });

  return c.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred.",
        requestId,
      },
    },
    500
  );
};
