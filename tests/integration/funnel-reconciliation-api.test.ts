import { beforeAll, describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin } from "./harness";
import type { TestHarness } from "./harness";

/**
 * Integration check for funnel reconciliation: stored responses are counted
 * from D1 even when no funnel session was tracked for them.
 */

let harness: TestHarness;
let adminCookie: string;

beforeAll(async () => {
  harness = await createHarness("funnel-reconciliation-api");
  adminCookie = await loginAsAdmin(harness);
});

describe("Funnel reconciliation with stored submissions", () => {
  it("reports a stored response that has no tracked funnel session", async () => {
    const created = await harness.fetch("/api/forms", {
      method: "POST",
      cookie: adminCookie,
      body: JSON.stringify({ title: "Form Rekonsiliasi" }),
    });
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

    // No `vid` is sent, so the submit creates no funnel completion.
    const untracked = await harness.fetch(`/api/f/${form.slug}/submit`, {
      method: "POST",
      body: JSON.stringify({ answers: { "f-nama": "Responden" } }),
    });
    expect(untracked.status).toBe(201);

    const before = await harness.fetch(`/api/forms/${form.id}/funnel`, {
      cookie: adminCookie,
    });
    expect(before.status).toBe(200);
    expect(before.body).toMatchObject({
      completed: 0,
      submissions: 1,
      submissionGap: 1,
    });

    // A client cannot report `submitted` itself: the events endpoint rejects it.
    const forged = await harness.fetch(`/api/f/${form.slug}/events`, {
      method: "POST",
      body: JSON.stringify({ event: "submitted", visitorKey: "visitor-integrasi-01" }),
    });
    expect(forged.status).toBe(400);
    const afterForged = await harness.fetch(`/api/forms/${form.id}/funnel`, {
      cookie: adminCookie,
    });
    expect(afterForged.body).toMatchObject({ completed: 0, submissions: 1 });

    // A tracked submit records completion. The record is fire-and-forget, so poll.
    const tracked = await harness.fetch(
      `/api/f/${form.slug}/submit?vid=visitor-integrasi-01`,
      {
        method: "POST",
        body: JSON.stringify({ answers: { "f-nama": "Responden dua" } }),
      }
    );
    expect(tracked.status).toBe(201);

    let after = before;
    for (let attempt = 0; attempt < 40 && after.body.completed !== 1; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      after = await harness.fetch(`/api/forms/${form.id}/funnel`, {
        cookie: adminCookie,
      });
    }
    expect(after.body).toMatchObject({
      completed: 1,
      submissions: 2,
      submissionGap: 1,
    });
  });
});
