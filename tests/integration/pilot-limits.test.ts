import { describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin, type TestHarness } from "./harness";

describe("Hosted form limit", () => {
  it("never lets concurrent creates or duplicates exceed the owner quota", async () => {
    const h = await createHarness("pilot-form-limit", {
      EDGEFORM_MODE: "hosted", CREATOR_EMAILS: "creator@example.com",
    });
    const cookie = await loginAsAdmin(h, "creator@example.com");
    const create = (title: string) => h.fetch("/api/forms", {
      cookie, method: "POST", body: JSON.stringify({ title }),
    });
    const { body: { form } } = await create("Seed");
    for (let i = 1; i < 24; i++) expect((await create(`Form ${i}`)).status).toBe(201);

    // Five creates race for the last free slot. Exactly one may succeed.
    const racing = await Promise.all(Array.from({ length: 5 }, (_, i) => create(`Race ${i}`)));
    expect(racing.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
    expect((await h.fetch("/api/forms", { cookie })).body.forms).toHaveLength(25);

    const duplicate = await h.fetch(`/api/forms/${form.id}/duplicate`, { cookie, method: "POST" });
    expect(duplicate.status).toBe(409);
    expect((await h.fetch("/api/forms", { cookie })).body.forms).toHaveLength(25);
  });
});

async function publishedForm(h: TestHarness, cookie: string, field: Record<string, unknown>) {
  const { body: { form } } = await h.fetch("/api/forms", { cookie, method: "POST", body: JSON.stringify({ title: "Limit" }) });
  const fields = await h.fetch(`/api/forms/${form.id}/fields`, { method: "PUT", cookie, body: JSON.stringify({ fields: [field] }) });
  expect(fields.status).toBe(200);
  const published = await h.fetch(`/api/forms/${form.id}`, { method: "PATCH", cookie, body: JSON.stringify({ status: "published" }) });
  expect(published.status).toBe(200);
  return form as { id: string; slug: string };
}

describe("Hosted response and file limits", () => {
  it("never lets concurrent submits exceed the response limit", async () => {
    const h = await createHarness("pilot-response-limit", {
      EDGEFORM_MODE: "hosted", CREATOR_EMAILS: "creator@example.com",
    });
    const cookie = await loginAsAdmin(h, "creator@example.com");
    const form = await publishedForm(h, cookie, { id: "name", type: "short_text", label: "Name" });

    // Seed 999 responses directly so the race starts on the last free slot.
    await h.db.prepare(
      "insert into submissions (id, form_id, answers_json, submitted_at) with recursive n(i) as (select 1 union all select i + 1 from n where i < 999) select 'seed-' || i, ?, '{}', ? from n"
    ).bind(form.id, Date.now()).run();

    const submit = (name: string) => h.fetch(`/api/f/${form.slug}/submit`, {
      method: "POST", body: JSON.stringify({ answers: { name } }),
    });
    const racing = await Promise.all(Array.from({ length: 5 }, (_, i) => submit(`Ada ${i}`)));
    expect(racing.map((r) => r.status).sort()).toEqual([201, 403, 403, 403, 403]);
    const count = await h.db.prepare("select count(*) as n from submissions where form_id = ?")
      .bind(form.id).first<{ n: number }>();
    expect(count?.n).toBe(1000);
    expect((await submit("Late")).status).toBe(403);
  });

  it("answers a retry from a respondent who already submitted with ALREADY_SUBMITTED, even on a full form", async () => {
    const h = await createHarness("pilot-retry-full", {
      EDGEFORM_MODE: "hosted", CREATOR_EMAILS: "creator@example.com",
    });
    const cookie = await loginAsAdmin(h, "creator@example.com");
    const form = await publishedForm(h, cookie, { id: "name", type: "short_text", label: "Name" });
    const patched = await h.fetch(`/api/forms/${form.id}`, {
      method: "PATCH", cookie, body: JSON.stringify({ requireGoogleLogin: true }),
    });
    expect(patched.status).toBe(200);

    const submit = () => h.fetch(`/api/f/${form.slug}/submit`, {
      method: "POST", cookie, body: JSON.stringify({ answers: { name: "Ada" } }),
    });
    expect((await submit()).status).toBe(201);
    // Fill the rest of the 1000-response budget so the form is full.
    await h.db.prepare(
      "insert into submissions (id, form_id, answers_json, submitted_at) with recursive n(i) as (select 1 union all select i + 1 from n where i < 999) select 'fill-' || i, ?, '{}', ? from n"
    ).bind(form.id, Date.now()).run();

    const retry = await submit();
    expect(retry.status).toBe(409);
    expect(retry.body?.error?.code).toBe("ALREADY_SUBMITTED");
  });

  it("never lets concurrent uploads exceed the per-form byte limit", async () => {
    const h = await createHarness("pilot-file-limit", {
      EDGEFORM_MODE: "hosted", CREATOR_EMAILS: "creator@example.com",
    });
    const cookie = await loginAsAdmin(h, "creator@example.com");
    const form = await publishedForm(h, cookie, {
      id: "attachment", type: "file_upload", label: "Attachment",
      options: { file: { accept: "text/plain", maxSizeMb: 5 } },
    });

    // Fill 24 MiB so exactly 1 MiB of the 25 MiB per-form budget is left.
    const MiB = 1024 * 1024;
    await h.db.prepare(
      "insert into file_uploads (id, form_id, field_id, file_name, content_type, size_bytes, storage_key, created_at) values ('seed', ?, 'attachment', 'seed.txt', 'text/plain', ?, 'b64:text/plain:', ?)"
    ).bind(form.id, 24 * MiB, Date.now()).run();

    const dataBase64 = btoa("a".repeat(MiB / 2));
    const upload = () => h.fetch("/api/uploads", {
      method: "POST",
      body: JSON.stringify({ slug: form.slug, fieldId: "attachment", fileName: "part.txt", contentType: "text/plain", dataBase64 }),
    });
    // Four 512 KiB uploads race for 1 MiB: exactly two may fit.
    const racing = await Promise.all(Array.from({ length: 4 }, upload));
    expect(racing.map((r) => r.status).sort()).toEqual([201, 201, 413, 413]);
    const total = await h.db.prepare("select coalesce(sum(size_bytes), 0) as bytes from file_uploads where form_id = ?")
      .bind(form.id).first<{ bytes: number }>();
    expect(total?.bytes).toBe(25 * MiB);
  });
});
