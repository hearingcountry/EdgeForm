import { createDatabase } from "@/server/database";
import { UploadsRepository } from "@/server/modules/uploads/uploads.repository";
import { describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin, type TestHarness } from "./harness";

const attachment = {
  fieldId: "attachment",
  fileName: "example.txt",
  contentType: "text/plain",
  dataBase64: btoa("test upload"),
};

async function publishUploadForm(harness: TestHarness) {
  const cookie = await loginAsAdmin(harness);
  const created = await harness.fetch("/api/forms", {
    method: "POST",
    cookie,
    body: JSON.stringify({ title: "Upload example" }),
  });
  expect(created.status).toBe(201);
  const { id, slug } = created.body.form;
  const fields = await harness.fetch(`/api/forms/${id}/fields`, {
    method: "PUT",
    cookie,
    body: JSON.stringify({
      fields: [{
        id: attachment.fieldId,
        type: "file_upload",
        label: "Attachment",
        options: { file: { accept: "text/plain", maxSizeMb: 5 } },
      }],
    }),
  });
  expect(fields.status).toBe(200);
  const published = await harness.fetch(`/api/forms/${id}`, {
    method: "PATCH",
    cookie,
    body: JSON.stringify({ status: "published" }),
  });
  expect(published.status).toBe(200);
  return { id, slug, cookie };
}

describe("Upload storage", () => {
  it("stores payloads in the R2 binding, streams downloads, and cleans up deleted forms", async () => {
    const objects = new Map<string, Uint8Array>();
    const harness = await createHarness("r2-uploads", {
      UPLOADS: {
        async put(key: string, data: Uint8Array) {
          objects.set(key, new Uint8Array(data));
        },
        async get(key: string) {
          const data = objects.get(key);
          return data ? { body: new Response(data).body, size: data.byteLength } : null;
        },
        async delete(keys: string | string[]) {
          for (const key of [keys].flat()) objects.delete(key);
        },
      },
    });
    const { id, slug, cookie } = await publishUploadForm(harness);
    const upload = await harness.fetch("/api/uploads", {
      method: "POST",
      body: JSON.stringify({ ...attachment, slug }),
    });
    expect(upload.status).toBe(201);
    const uploadId = upload.body.upload.id;
    const row = await harness.db
      .prepare("select storage_key from file_uploads where id = ?")
      .bind(uploadId)
      .first<{ storage_key: string }>();
    expect(row?.storage_key).toBe(`uploads/${id}/${uploadId}`);
    expect(objects.get(row!.storage_key)).toEqual(new TextEncoder().encode("test upload"));

    expect((await harness.fetch(upload.body.upload.url)).status).toBe(404);
    const download = await harness.fetch(upload.body.upload.url, { cookie });
    expect(download.status).toBe(200);
    expect(download.body).toBe("test upload");
    expect(download.headers.get("content-length")).toBe("11");
    expect(download.headers.get("content-disposition")).toContain("example.txt");

    // Previously stored D1 uploads are readable after R2 is enabled.
    await harness.db
      .prepare("update file_uploads set storage_key = ? where id = ?")
      .bind(`b64:text/plain:${attachment.dataBase64}`, uploadId)
      .run();
    const legacy = await harness.fetch(upload.body.upload.url, { cookie });
    expect(legacy.status).toBe(200);
    expect(legacy.body).toBe("test upload");
    await harness.db
      .prepare("update file_uploads set storage_key = ? where id = ?")
      .bind(row!.storage_key, uploadId)
      .run();

    const deleted = await harness.fetch(`/api/forms/${id}`, { method: "DELETE", cookie });
    expect(deleted.status).toBe(200);
    expect(objects.size).toBe(0);
    expect((await harness.fetch(upload.body.upload.url, { cookie })).status).toBe(404);
  });

  it("links files atomically and removes the attachment with its response", async () => {
    const h = await createHarness("upload-claim", { EDGEFORM_MODE: "hosted", ADMIN_EMAILS: "admin@example.com,other@example.com" });
    const { id, slug, cookie } = await publishUploadForm(h);
    const other = await loginAsAdmin(h, "other@example.com");
    const upload = () => h.fetch("/api/uploads", {
      method: "POST", body: JSON.stringify({ ...attachment, slug }),
    });
    const file = (await upload()).body.upload;
    expect((await h.fetch(file.url, { cookie: other })).status).toBe(404);
    const submit = () => h.fetch("/api/f/" + slug + "/submit", {
      method: "POST", body: JSON.stringify({ answers: { attachment: file } }),
    });
    const response = await submit();
    expect(response.status).toBe(201);
    expect((await submit()).status).toBe(400);
    const list = await h.fetch("/api/forms/" + id + "/submissions", { cookie });
    expect(list.body.total).toBe(1);
    const removed = await h.fetch("/api/forms/" + id + "/submissions/" + response.body.submissionId,
      { method: "DELETE", cookie });
    expect(removed.status).toBe(200);
    expect((await h.fetch(file.url, { cookie })).status).toBe(404);
    await h.fetch("/api/forms/" + id, { cookie, method: "PATCH", body: JSON.stringify({ requireGoogleLogin: true }) });
    expect((await upload()).status).toBe(401);
    await h.fetch("/api/forms/" + id, { cookie, method: "PATCH", body: JSON.stringify({ status: "closed" }) });
    expect((await upload()).status).toBe(403);
  });

  it("retries expired object cleanup after a storage outage", async () => {
    const objects = new Set<string>();
    let offline = true;
    const bucket = {
      async put(key: string) { objects.add(key); },
      async delete(keys: string[]) {
        if (offline) throw new Error("Offline");
        for (const key of keys) objects.delete(key);
      },
    };
    const h = await createHarness("cleanup", { UPLOADS: bucket });
    const { slug } = await publishUploadForm(h);
    const result = await h.fetch("/api/uploads", {
      method: "POST", body: JSON.stringify({ ...attachment, slug }),
    });
    expect(result.status).toBe(201);
    const repo = new UploadsRepository(createDatabase(h.db as never));
    const later = Date.now() + 86_400_001;
    await expect(repo.sweep(bucket as never, later)).rejects.toThrow("Offline");
    expect(objects.size).toBe(1);
    expect(await repo.findById(result.body.upload.id)).not.toBeNull();
    offline = false;
    await repo.sweep(bucket as never, later);
    expect(objects.size).toBe(0);
    expect(await repo.findById(result.body.upload.id)).toBeNull();
  });

  it("retains the inline fallback and reports when a file exceeds it", async () => {
    const harness = await createHarness("inline-uploads");
    const { slug, cookie } = await publishUploadForm(harness);
    const upload = await harness.fetch("/api/uploads", {
      method: "POST",
      body: JSON.stringify({ ...attachment, slug }),
    });
    expect(upload.status).toBe(201);
    expect((await harness.fetch(upload.body.upload.url, { cookie })).body).toBe("test upload");

    const tooLarge = await harness.fetch("/api/uploads", {
      method: "POST",
      body: JSON.stringify({
        ...attachment,
        slug,
        dataBase64: btoa("x".repeat(1_500_000)),
      }),
    });
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body?.error?.code).toBe("UPLOAD_STORAGE_LIMIT");
  });
});
