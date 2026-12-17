import type { ContentfulStatusCode } from "hono/utils/http-status";

export class HttpException extends Error {
  public readonly status: ContentfulStatusCode;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    status: ContentfulStatusCode,
    code: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class BadRequestException extends HttpException {
  constructor(message = "Bad request", details?: Record<string, unknown>) {
    super(400, "BAD_REQUEST", message, details);
  }
}

export class UnauthorizedException extends HttpException {
  constructor(message = "Authentication required") {
    super(401, "UNAUTHORIZED", message);
  }
}

export class ForbiddenException extends HttpException {
  constructor(message = "Forbidden") {
    super(403, "FORBIDDEN", message);
  }
}

export class NotFoundException extends HttpException {
  constructor(message = "Resource not found") {
    super(404, "NOT_FOUND", message);
  }
}

export class ConflictException extends HttpException {
  constructor(
    message = "Resource conflict",
    code = "CONFLICT",
    details?: Record<string, unknown>
  ) {
    super(409, code, message, details);
  }
}

export class TooManyRequestsException extends HttpException {
  constructor(
    message = "Too many requests. Please try again shortly.",
    details?: Record<string, unknown>
  ) {
    super(429, "TOO_MANY_REQUESTS", message, details);
  }
}
