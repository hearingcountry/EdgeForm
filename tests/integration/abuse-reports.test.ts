import { describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin, type TestHarness } from "./harness";

async function setup() {
  const h = await createHarness("abuse-reports", {
    EDGEFORM_MODE: "hosted",
    CREATOR_EMAILS: "a@example.com, b@example.com",
  });
  const owner = await loginAsAdmin(h, "a@example.com");
  const other = await loginAsAdmin(h, "b@example.com");
  const respondent = await loginAsAdmin(h, "r@example.com");
  const { body: { form } } = await h.fetch("/api/forms", {
    cookie: owner, method: "POST", body: JSON.stringify({ title: "Report target" }),
  });
  const fields = await h.fetch(`/api/forms/${form.id}/fields`, {
    method: "PUT", cookie: owner,
    body: JSON.stringify({ fields: [{ id: "name", type: "short_text", label: "Name" }] }),
  });
  expect(fields.status).toBe(200);
  const published = await h.fetch(`/api/forms/${form.id}`, {
    method: "PATCH", cookie: owner, body: JSON.stringify({ status: "published" }),
  });
  expect(published.status).toBe(200);
  return { h, owner, other, respondent, formId: form.id as string, slug: form.slug as string };
}

const report = (h: TestHarness, slug: string, ip: string, body: unknown = { reason: "spam" }) =>
  h.fetch(`/api/f/${slug}/report`, {
    method: "POST",
    headers: { "CF-Connecting-IP": ip },
    body: JSON.stringify(body),
  });

const storedCount = async (h: TestHarness, formId: string) =>
  (await h.db.prepare("select count(*) as n from abuse_reports where form_id = ?")
    .bind(formId).first<{ n: number }>())?.n;

describe("Abuse reports", () => {
  it("stores a report and returns 202 without exposing the reporter", async () => {
    const { h, owner, formId, slug } = await setup();

    const res = await report(h, slug, "203.0.113.1", { reason: "scam", details: "Minta kata sandi" });
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ ok: true });
    expect(await storedCount(h, formId)).toBe(1);

    const list = await h.fetch(`/api/forms/${formId}/reports`, { cookie: owner });
    expect(list.status).toBe(200);
    expect(list.body.reports).toHaveLength(1);
    expect(list.body.reports[0]).toMatchObject({ reason: "scam", details: "Minta kata sandi", status: "open", reviewedAt: null });
    expect(list.body.reports[0].reporterIpHash).toBeUndefined();
  });

  it("returns 202 but stores nothing after five reports from one IP in an hour", async () => {
    const { h, formId, slug } = await setup();

    for (let i = 0; i < 6; i++) {
      expect((await report(h, slug, "203.0.113.2")).status).toBe(202);
    }
    expect(await storedCount(h, formId)).toBe(5);

    // Another IP still gets through, so the limit is per IP and not per form.
    expect((await report(h, slug, "203.0.113.3")).status).toBe(202);
    expect(await storedCount(h, formId)).toBe(6);
  });

  it("removes a form's reports with the form", async () => {
    const { h, owner, formId, slug } = await setup();
    await report(h, slug, "203.0.113.6");
    expect((await h.fetch(`/api/forms/${formId}`, { method: "DELETE", cookie: owner })).status).toBe(200);
    expect(await storedCount(h, formId)).toBe(0);
  });

  it("returns 202 for an unknown slug and rejects invalid reasons before storing", async () => {
    const { h, formId, slug } = await setup();

    expect((await report(h, "no-such-form", "203.0.113.4")).status).toBe(202);
    expect((await report(h, slug, "203.0.113.4", { reason: "bogus" })).status).toBe(400);
    expect(await storedCount(h, formId)).toBe(0);
  });

  it("lets only the owner or an admin list and update reports", async () => {
    const { h, owner, other, respondent, formId, slug } = await setup();
    await report(h, slug, "203.0.113.5");
    const reportId = (await h.db.prepare("select id from abuse_reports where form_id = ?")
      .bind(formId).first<{ id: string }>())!.id;
    const admin = await loginAsAdmin(h, "admin@example.com");

    for (const cookie of [other, respondent]) {
      expect((await h.fetch(`/api/forms/${formId}/reports`, { cookie })).status).toBe(403);
      expect((await h.fetch(`/api/forms/${formId}/reports/${reportId}`, {
        method: "PATCH", cookie, body: JSON.stringify({ status: "dismissed" }),
      })).status).toBe(403);
    }
    expect((await h.fetch(`/api/forms/${formId}/reports`)).status).toBe(401);

    const reviewed = await h.fetch(`/api/forms/${formId}/reports/${reportId}`, {
      method: "PATCH", cookie: owner, body: JSON.stringify({ status: "reviewed" }),
    });
    expect(reviewed.status).toBe(200);
    expect(reviewed.body.report).toMatchObject({ id: reportId, status: "reviewed" });
    expect(reviewed.body.report.reviewedAt).toEqual(expect.any(Number));

    const reopened = await h.fetch(`/api/forms/${formId}/reports/${reportId}`, {
      method: "PATCH", cookie: admin, body: JSON.stringify({ status: "open" }),
    });
    expect(reopened.status).toBe(200);
    expect(reopened.body.report.reviewedAt).toBeNull();

    expect((await h.fetch(`/api/forms/${formId}/reports/${reportId}`, {
      method: "PATCH", cookie: owner, body: JSON.stringify({ status: "closed" }),
    })).status).toBe(400);
  });
});
