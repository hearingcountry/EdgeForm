import { beforeAll, describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin } from "./harness";
import type { TestHarness } from "./harness";

/**
 * Integration tests for the public + admin form API. These drive the real
 * Worker entrypoint against a migrated local SQLite database (D1 shim).
 */

let harness: TestHarness;
let adminCookie: string;

beforeAll(async () => {
  harness = await createHarness("public-form-api");
  adminCookie = await loginAsAdmin(harness);
});

describe("Public form API", () => {
  it("rejects an unknown slug with 404", async () => {
    const res = await harness.fetch("/api/f/tidak-ada-form-ini");
    expect(res.status).toBe(404);
    expect(res.body?.error?.code).toBe("NOT_FOUND");
  });

  it("rejects unauthenticated access to the admin forms API", async () => {
    const res = await harness.fetch("/api/forms");
    expect(res.status).toBe(401);
    expect(res.body?.error?.code).toBe("UNAUTHORIZED");
  });

  it("creates a form as admin and returns it", async () => {
    const res = await harness.fetch("/api/forms", {
      method: "POST",
      cookie: adminCookie,
      body: JSON.stringify({
        title: "Form Integrasi",
        description: "Form untuk tes integrasi",
      }),
    });

    expect(res.status).toBe(201);
    expect(res.body?.form?.title).toBe("Form Integrasi");
    expect(res.body?.form?.status).toBe("draft");
    expect(res.body?.form?.slug).toBeTruthy();

    const funnelPath = `/api/forms/${res.body.form.id}/funnel`;
    const anonymous = await harness.fetch(funnelPath);
    expect(anonymous.status).toBe(401);

    const funnel = await harness.fetch(funnelPath, { cookie: adminCookie });
    expect(funnel.status).toBe(200);
    expect(funnel.body).toMatchObject({
      opened: 0,
      started: 0,
      completed: 0,
    });
  });

  it("publishes a form and accepts a public submission", async () => {
    const created = await harness.fetch("/api/forms", {
      method: "POST",
      cookie: adminCookie,
      body: JSON.stringify({ title: "Form Publik Integrasi" }),
    });
    expect(created.status).toBe(201);
    const form = created.body.form;

    const fieldsRes = await harness.fetch(`/api/forms/${form.id}/fields`, {
      method: "PUT",
      cookie: adminCookie,
      body: JSON.stringify({
        fields: [
          {
            id: "f-nama",
            type: "short_text",
            label: "Nama",
            description: "",
            placeholder: "",
            options: {},
            validation: { format: "none" },
            isRequired: true,
          },
          {
            id: "f-pilih",
            type: "single_choice",
            label: "Pilih satu",
            description: "",
            placeholder: "",
            options: {
              choices: [
                { id: "c1", label: "Ya" },
                { id: "c2", label: "Tidak" },
              ],
            },
            validation: { format: "none" },
            isRequired: false,
          },
        ],
      }),
    });
    expect(fieldsRes.status).toBe(200);

    const published = await harness.fetch(`/api/forms/${form.id}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: JSON.stringify({ status: "published" }),
    });
    expect(published.status).toBe(200);
    expect(published.body?.form?.status).toBe("published");

    // Public read works without a session.
    const publicRes = await harness.fetch(`/api/f/${form.slug}`);
    expect(publicRes.status).toBe(200);
    expect(publicRes.body?.form?.fields).toHaveLength(2);

    // A valid submission is accepted.
    const submitRes = await harness.fetch(`/api/f/${form.slug}/submit`, {
      method: "POST",
      body: JSON.stringify({
        answers: { "f-nama": "Dicky", "f-pilih": "Ya" },
      }),
    });
    expect(submitRes.status).toBe(201);
    expect(submitRes.body?.submissionId).toBeTruthy();

    // A missing required field is rejected with 400 and field errors.
    const invalidRes = await harness.fetch(`/api/f/${form.slug}/submit`, {
      method: "POST",
      body: JSON.stringify({ answers: { "f-pilih": "Ya" } }),
    });
    expect(invalidRes.status).toBe(400);
    expect(
      invalidRes.body?.error?.details?.fieldErrors?.["f-nama"]
    ).toBeTruthy();
  });

  it("rejects a duplicate submission with 409 when one account may only respond once", async () => {
    const created = await harness.fetch("/api/forms", {
      method: "POST",
      cookie: adminCookie,
      body: JSON.stringify({ title: "Form Anti Duplikat" }),
    });
    const form = created.body.form;

    await harness.fetch(`/api/forms/${form.id}/fields`, {
      method: "PUT",
      cookie: adminCookie,
      body: JSON.stringify({
        fields: [
          {
            id: "f-satu",
            type: "short_text",
            label: "Jawaban",
            description: "",
            placeholder: "",
            options: {},
            validation: { format: "none" },
            isRequired: true,
          },
        ],
      }),
    });

    await harness.fetch(`/api/forms/${form.id}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: JSON.stringify({ status: "published", requireGoogleLogin: true }),
    });

    const first = await harness.fetch(`/api/f/${form.slug}/submit`, {
      method: "POST",
      cookie: adminCookie,
      body: JSON.stringify({ answers: { "f-satu": "pertama" } }),
    });
    expect(first.status).toBe(201);

    const second = await harness.fetch(`/api/f/${form.slug}/submit`, {
      method: "POST",
      cookie: adminCookie,
      body: JSON.stringify({ answers: { "f-satu": "kedua" } }),
    });
    expect(second.status).toBe(409);
    expect(second.body?.error?.code).toBe("ALREADY_SUBMITTED");
  });

  it("exports submissions as CSV for the owning admin", async () => {
    const list = await harness.fetch("/api/forms", { cookie: adminCookie });
    expect(list.status).toBe(200);
    expect(list.body?.forms?.length).toBeGreaterThan(0);

    const firstFormId = list.body.forms[0].id;
    const csv = await harness.fetch(
      `/api/forms/${firstFormId}/submissions/export?format=csv`,
      { cookie: adminCookie }
    );
    expect(csv.status).toBe(200);
    expect(typeof csv.body).toBe("string");
    expect(csv.body).toContain("Submission ID");
  });

  it("exposes a health endpoint that reports the database connection", async () => {
    const res = await harness.fetch("/api/health");
    expect(res.status).toBe(200);
    expect(res.body?.status).toBe("ok");
    expect(res.body?.database).toBe("connected");
  });

  it("keeps the D1 binding reachable inside the Worker", async () => {
    const result = await harness.db
      .prepare("SELECT 1 AS ok")
      .first<{ ok: number }>();
    expect(result?.ok).toBe(1);
  });

  it("returns 404 for an unknown API endpoint", async () => {
    const res = await harness.fetch("/api/tidak-ada-endpoint");
    expect(res.status).toBe(404);
    expect(res.body?.error?.code).toBe("NOT_FOUND");
  });
});
