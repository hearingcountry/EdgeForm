import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../../common/types/app-env";
import { rateLimitGuard } from "../../common/guards/rate-limit.guard";
import { parseJsonBody } from "../../common/pipes/zod-validation.pipe";
import { UploadsRepository } from "./uploads.repository";
import { UploadsService } from "./uploads.service";

/**
 * Request body for `POST /uploads`. `dataBase64` carries the raw base64 payload
 * (without the `data:` URL prefix) produced by FileReader on the client. The
 * target form may be identified by `formId` (builder/admin flows) or by `slug`
 * (the public player, which only knows the slug).
 */
export const createUploadSchema = z
  .object({
    formId: z.string().min(1).max(64).optional(),
    slug: z.string().min(1).max(64).optional(),
    fieldId: z.string().min(1).max(64),
    fileName: z.string().trim().min(1).max(255),
    contentType: z.string().max(200).default(""),
    sizeBytes: z.number().int().min(0).max(20 * 1024 * 1024).default(0),
    dataBase64: z.string().min(1),
  })
  .refine((body) => Boolean(body.formId) || Boolean(body.slug), {
    message: "formId or slug is required",
    path: ["formId"],
  });
export type CreateUploadInput = z.infer<typeof createUploadSchema>;

/** Strips characters that could break out of a Content-Disposition header. */
function sanitizeFileName(name: string): string {
  return name.replace(/[\r\n"\\]/g, "_").slice(0, 255) || "download";
}

/**
 * Public uploads module. Respondents (not admins) upload files while answering
 * a `file_upload` question, so these routes are intentionally unauthenticated
 * and protected only by a per-IP rate limit.
 */
export function createUploadsController(): Hono<AppEnv> {
  const router = new Hono<AppEnv>();

  const getService = (c: { get: (k: "db") => AppEnv["Variables"]["db"] }) =>
    new UploadsService(new UploadsRepository(c.get("db")));

  router.post(
    "/",
    rateLimitGuard({ bucket: "upload", limit: 20, windowMs: 60_000 }),
    async (c) => {
      const body = await parseJsonBody(c, createUploadSchema);
      const result = await getService(c).createUpload(body);
      return c.json(result, 201);
    }
  );
  router.get("/:id", async (c) => {
    const { record, bytes } = await getService(c).getUploadForDownload(
      c.req.param("id")
    );
    const encodedName = encodeURIComponent(sanitizeFileName(record.fileName));

    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": record.contentType || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${encodedName}"; filename*=UTF-8''${encodedName}`,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, max-age=3600",
      },
    });
  });

  return router;
}
