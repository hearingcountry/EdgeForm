import { PILOT } from "@/shared/pilot";
import { UPLOAD_OBJECT_PREFIX, UploadsRepository } from "./uploads.repository";
import type { FileUploadRow } from "../../database";
import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from "../../common/exceptions/http.exception";
import { logError } from "../../common/utils/logger.util";
import {
  fieldOptionsSchema,
  type FileConfig,
} from "@/shared/schemas/form.schema";

/** Default accept list and size cap when a field is missing its file config. */
export const DEFAULT_FILE_CONFIG: FileConfig = {
  accept: "image/*,application/pdf",
  maxSizeMb: 5,
};

// Leave room for base64 expansion and the other columns in D1's 2 MB row limit.
const MAX_INLINE_FILE_BYTES = 1_490_000;

/**
 * Matches a MIME type against an `accept` list such as
 * `image/*,application/pdf`. Supports exact types and `type/*` wildcards.
 * An empty accept list accepts everything.
 */
export function isContentTypeAccepted(
  contentType: string,
  accept: string
): boolean {
  const normalized = contentType.trim().toLowerCase();
  const entries = accept
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (entries.length === 0) return true;

  return entries.some((entry) => {
    if (entry.endsWith("/*")) {
      const prefix = entry.slice(0, -1); // keep trailing slash
      return normalized.startsWith(prefix);
    }
    return normalized === entry;
  });
}

/** Decodes a base64 payload (ignoring any data-URL prefix) to its byte length. */
export function decodeBase64Payload(raw: string): Uint8Array {
  const commaIndex = raw.indexOf(",");
  const body =
    raw.startsWith("data:") && commaIndex >= 0 ? raw.slice(commaIndex + 1) : raw;
  const binary = atob(body.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function parseFileConfig(optionsJson: string): FileConfig {
  try {
    const options = fieldOptionsSchema.parse(JSON.parse(optionsJson));
    return options.file ?? DEFAULT_FILE_CONFIG;
  } catch {
    return DEFAULT_FILE_CONFIG;
  }
}

/**
 * Returns the upload id if `value` is a `file_upload` answer, else null.
 * `file_upload` answers are the only ones shaped like `{ id, fileName, ... }`.
 */
export function extractUploadId(value: unknown): string | null {
  if (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    typeof (value as { id?: unknown }).id === "string"
  ) {
    return (value as { id: string }).id;
  }
  return null;
}

/**
 * Collects the upload ids referenced by a map of raw answer values (keyed by
 * field id). Used to link uploads to their submission after a successful submit.
 */
export function collectUploadIds(answers: Record<string, unknown>): string[] {
  const ids: string[] = [];
  for (const value of Object.values(answers)) {
    const id = extractUploadId(value);
    if (id) ids.push(id);
  }
  return ids;
}

/** Deletes R2 objects in batches of 1,000. Failures are logged; the D1 rows are already gone. */
export async function deleteUploadObjects(bucket: R2Bucket, keys: string[], scopeId: string) {
  for (let index = 0; index < keys.length; index += 1_000) {
    try {
      await bucket.delete(keys.slice(index, index + 1_000));
    } catch (error) {
      logError("upload_object_cleanup_failed", { scopeId, error: String(error) });
    }
  }
}

export interface UploadResult {
  upload: {
    id: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    url: string;
  };
}

export class UploadsService {
  constructor(
    private readonly repo: UploadsRepository,
    private readonly bucket?: Pick<R2Bucket, "put" | "get" | "delete">,
    private readonly hosted = false
  ) {}

  /**
   * Accepts a base64-encoded file for a `file_upload` field, enforcing the
   * field's accept list and size cap before persisting it.
   */
  async createUpload(input: {
    formId?: string;
    slug?: string;
    fieldId: string;
    fileName: string;
    contentType: string;
    sizeBytes: number;
    dataBase64: string;
  }, signedIn: boolean): Promise<UploadResult> {
    const form = input.formId
      ? await this.repo.findFormById(input.formId)
      : input.slug
        ? await this.repo.findFormBySlug(input.slug)
        : null;
    if (!form) {
      throw new NotFoundException("This form could not be found.");
    }

    if (form.status !== "published" || (form.closesAt !== null && form.closesAt <= Date.now())) {
      throw new HttpException(403, "FORM_CLOSED", "This form is not accepting uploads.");
    }
    if (form.requireGoogleLogin && !signedIn) {
      throw new HttpException(401, "LOGIN_REQUIRED", "Sign in before uploading a file.");
    }

    const field = await this.repo.findFieldById(input.fieldId);
    if (!field || field.formId !== form.id || field.isArchived === 1) {
      throw new BadRequestException("This upload target is no longer available.");
    }
    if (field.type !== "file_upload") {
      throw new BadRequestException("This question does not accept file uploads.");
    }

    const fileConfig = parseFileConfig(field.optionsJson);
    const maxBytes = fileConfig.maxSizeMb * 1024 * 1024;

    if (!isContentTypeAccepted(input.contentType, fileConfig.accept)) {
      throw new BadRequestException(
        "This file type is not accepted. Allowed: " + fileConfig.accept,
        { accept: fileConfig.accept }
      );
    }

    let bytes: Uint8Array;
    try {
      bytes = decodeBase64Payload(input.dataBase64);
    } catch {
      throw new BadRequestException("The uploaded file could not be decoded.");
    }

    // The decoded length is authoritative so a client cannot under-report size.
    if (bytes.byteLength > maxBytes) {
      throw new BadRequestException(
        `File must be smaller than ${fileConfig.maxSizeMb} MB`,
        { maxSizeMb: fileConfig.maxSizeMb }
      );
    }
    if (bytes.byteLength === 0) {
      throw new BadRequestException("The uploaded file is empty.");
    }

    if (!this.bucket && bytes.byteLength > MAX_INLINE_FILE_BYTES) {
      throw new HttpException(
        413,
        "UPLOAD_STORAGE_LIMIT",
        "This instance accepts files up to 1.49 MB until R2 upload storage is configured.",
        { maxBytes: MAX_INLINE_FILE_BYTES }
      );
    }

    const id = crypto.randomUUID();
    const storageKey = this.bucket
      ? `${UPLOAD_OBJECT_PREFIX}${form.id}/${id}`
      : `b64:${input.contentType}:${toBase64(bytes)}`;

    if (this.bucket) await this.bucket.put(storageKey, bytes);

    let row: FileUploadRow;
    try {
      row = await this.repo.create({
        id,
        formId: form.id,
        fieldId: input.fieldId,
        fileName: input.fileName,
        contentType: input.contentType,
        sizeBytes: bytes.byteLength,
        storageKey,
        createdAt: Date.now(),
      }, this.hosted ? { maxBytes: PILOT.fileBytesPerForm, maxResponses: PILOT.responsesPerForm } : undefined);
    } catch (error) {
      await this.bucket?.delete(storageKey).catch(() => {
        logError("upload_object_cleanup_failed", { storageKey });
      });
      // Only the hosted limit check writes a NULL created_at.
      if (String(error).includes("NOT NULL constraint failed: file_uploads.created_at") ||
          String((error as Error)?.cause).includes("NOT NULL constraint failed: file_uploads.created_at")) {
        throw new HttpException(413, "HOSTED_LIMIT", "This form has reached its hosted upload limit.");
      }
      throw error;
    }

    return {
      upload: {
        id: row.id,
        fileName: row.fileName,
        contentType: row.contentType,
        sizeBytes: row.sizeBytes,
        url: `/api/uploads/${row.id}`,
      },
    };
  }

  /** Streams R2 uploads and decodes existing inline uploads. */
  async getUploadForDownload(
    id: string, ownerId: string | null
  ): Promise<{
    record: FileUploadRow;
    body: ReadableStream | Uint8Array;
    sizeBytes: number;
  }> {
    const row = ownerId ? await this.repo.findById(id) : null;
    if (!row || (!row.submissionId && row.createdAt <= Date.now() - 86_400_000) ||
        (await this.repo.findFormById(row.formId))?.ownerId !== ownerId) {
      throw new NotFoundException("This file could not be found.");
    }

    if (row.storageKey.startsWith(UPLOAD_OBJECT_PREFIX)) {
      if (!this.bucket) {
        throw new HttpException(
          503,
          "UPLOAD_STORAGE_UNAVAILABLE",
          "R2 upload storage is unavailable."
        );
      }
      const object = await this.bucket.get(row.storageKey);
      if (!object) throw new NotFoundException("This file could not be found.");
      return { record: row, body: object.body, sizeBytes: object.size };
    }

    if (!row.storageKey.startsWith("b64:")) {
      throw new NotFoundException("This file is stored elsewhere and cannot be served.");
    }

    // storage_key format: b64:<contentType>:<base64>
    const rest = row.storageKey.slice(4);
    const separatorIndex = rest.indexOf(":");
    const payload = separatorIndex >= 0 ? rest.slice(separatorIndex + 1) : rest;

    let bytes: Uint8Array;
    try {
      bytes = decodeBase64Payload(payload);
    } catch {
      throw new NotFoundException("This file could not be read.");
    }

    return { record: row, body: bytes, sizeBytes: bytes.byteLength };
  }
}
