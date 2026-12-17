import type { Context } from "hono";
import type { z } from "zod";
import { BadRequestException } from "../exceptions/http.exception";

export async function parseJsonBody<T extends z.ZodType>(
  c: Context,
  schema: T
): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    throw new BadRequestException("Invalid JSON request body");
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const pathKey = issue.path.length > 0 ? issue.path.join(".") : "_root";
      if (!fieldErrors[pathKey]) {
        fieldErrors[pathKey] = issue.message;
      }
    }
    throw new BadRequestException("Validation failed", { fieldErrors });
  }
  return parsed.data;
}
