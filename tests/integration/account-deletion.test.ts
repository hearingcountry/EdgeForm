import { describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin, type TestHarness } from "./harness";

const upload = { fileName: "receipt.txt", contentType: "text/plain", dataBase64: btoa("receipt") };

async function setup() {
  const objects = new Map<string, Uint8Array>();
  const h = await createHarness("account-deletion", {
    EDGEFORM_MODE: "hosted",
    CREATOR_EMAILS: "a@example.com, b@example.com",
    UPLOADS: {
      async put(key: string, data: Uint8Array) { objects.set(key, new Uint8Array(data)); },
      async get() { return null; },
      async delete(keys: string | string[]) { for (const key of [keys].flat()) objects.delete(key); },
    },
  });
  const a = await loginAsAdmin(h, "a@example.com");
  const b = await loginAsAdmin(h, "b@example.com");
  const ownerId = async (cookie: string) => (await h.fetch("/api/auth/me", { cookie })).body.user.id as string;
  const seedForm = async (cookie: string, title: string) => {
    const { body: { form } } = await h.fetch("/api/forms", { cookie, method: "POST", body: JSON.stringify({ title }) });
    const fieldId = crypto.randomUUID(); // field ids are globally unique
    const fields = await h.fetch(`/api/forms/${form.id}/fields`, {
      method: "PUT", cookie, body: JSON.stringify({ fields: [{
        id: fieldId, type: "file_upload", label: "Attachment",
        options: { file: { accept: "text/plain", maxSizeMb: 5 } },
      }] }),
    });
    expect(fields.status).toBe(200);
    expect((await h.fetch(`/api/forms/${form.id}`, {
      method: "PATCH", cookie, body: JSON.stringify({ status: "published" }),
    })).status).toBe(200);
    const file = await h.fetch("/api/uploads", { method: "POST", body: JSON.stringify({ ...upload, fieldId, formId: form.id }) });
    expect(file.status).toBe(201);
    const submitted = await h.fetch(`/api/f/${form.slug}/submit`, {
      method: "POST", body: JSON.stringify({ answers: { [fieldId]: file.body.upload } }),
    });
    expect(submitted.status).toBe(201);
    return { id: form.id as string, slug: form.slug as string, key: `uploads/${form.id}/${file.body.upload.id}` };
  };
  return { h, a, b, objects, ownerId, seedForm };
}

async function count(h: TestHarness, sql: string, ...binds: unknown[]) {
  return (await h.db.prepare(sql).bind(...binds).first<{ n: number }>())!.n;
}

describe("Account deletion", () => {
  it("rejects callers who are neither the owner nor an admin, and requires confirmation", async () => {
    const { h, a, b, objects, ownerId, seedForm } = await setup();
    const aId = await ownerId(a);
    const form = await seedForm(a, "Owner A");

    const del = (cookie: string | undefined, body: unknown) => h.fetch(`/api/auth/users/${aId}`, {
      method: "DELETE", cookie, body: JSON.stringify(body),
    });
    expect((await del(undefined, { confirm: "DELETE" })).status).toBe(401);
    expect((await del(b, { confirm: "DELETE" })).status).toBe(403);
    expect((await del(a, {})).status).toBe(400);
    expect((await del(a, { confirm: "yes" })).status).toBe(400);

    expect(await count(h, "select count(*) as n from forms where id = ?", form.id)).toBe(1);
    expect(objects.has(form.key)).toBe(true);
  });

  it("removes the owner's forms, responses, uploads and R2 objects, and leaves other owners untouched", async () => {
    const { h, a, b, objects, ownerId, seedForm } = await setup();
    const aId = await ownerId(a);
    const bId = await ownerId(b);
    const formA = await seedForm(a, "Owner A");
    const formB = await seedForm(b, "Owner B");
    expect(objects.has(formA.key) && objects.has(formB.key)).toBe(true);

    const deleted = await h.fetch(`/api/auth/users/${aId}`, {
      method: "DELETE", cookie: a, body: JSON.stringify({ confirm: "DELETE" }),
    });
    expect(deleted.status).toBe(200);
    expect(deleted.headers.get("set-cookie")).toContain("edgeform_session=;");

    expect(await count(h, "select count(*) as n from users where id = ?", aId)).toBe(0);
    expect(await count(h, "select count(*) as n from sessions where user_id = ?", aId)).toBe(0);
    expect(await count(h, "select count(*) as n from forms where owner_id = ?", aId)).toBe(0);
    expect(await count(h, "select count(*) as n from fields where form_id = ?", formA.id)).toBe(0);
    expect(await count(h, "select count(*) as n from submissions where form_id = ?", formA.id)).toBe(0);
    expect(await count(h, "select count(*) as n from file_uploads where form_id = ?", formA.id)).toBe(0);
    expect(objects.has(formA.key)).toBe(false);
    expect((await h.fetch("/api/f/" + formA.slug)).status).toBe(404);
    expect((await h.fetch("/api/auth/me", { cookie: a })).body.user).toBeNull();

    expect(await count(h, "select count(*) as n from users where id = ?", bId)).toBe(1);
    expect(await count(h, "select count(*) as n from forms where owner_id = ?", bId)).toBe(1);
    expect(await count(h, "select count(*) as n from submissions where form_id = ?", formB.id)).toBe(1);
    expect(await count(h, "select count(*) as n from file_uploads where form_id = ?", formB.id)).toBe(1);
    expect(objects.has(formB.key)).toBe(true);
    expect((await h.fetch("/api/f/" + formB.slug)).status).toBe(200);
    expect((await h.fetch(`/api/forms/${formB.id}`, { cookie: b })).status).toBe(200);
  });

  it("lets an administrator delete another owner's account", async () => {
    const { h, b, objects, ownerId, seedForm } = await setup();
    const bId = await ownerId(b);
    const formB = await seedForm(b, "Owner B");
    const admin = await loginAsAdmin(h);

    const deleted = await h.fetch(`/api/auth/users/${bId}`, {
      method: "DELETE", cookie: admin, body: JSON.stringify({ confirm: "DELETE" }),
    });
    expect(deleted.status).toBe(200);
    expect(await count(h, "select count(*) as n from forms where id = ?", formB.id)).toBe(0);
    expect(objects.has(formB.key)).toBe(false);
    expect((await h.fetch(`/api/auth/users/${bId}`, {
      method: "DELETE", cookie: admin, body: JSON.stringify({ confirm: "DELETE" }),
    })).status).toBe(404);
  });
});
