import { describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin } from "./harness";

const OLD = 1_700_000_000_000;
const RECENT = Date.now() - 3_600_000;

describe("Pilot usage endpoint", () => {
  it("returns operator-only aggregates without answers, emails or file names", async () => {
    const h = await createHarness("pilot-usage", {
      EDGEFORM_MODE: "hosted",
      CREATOR_EMAILS: "creator@example.com",
    });
    const operator = await loginAsAdmin(h, "admin@example.com");
    const creator = await loginAsAdmin(h, "creator@example.com");
    const respondent = await loginAsAdmin(h, "r@example.com");
    await loginAsAdmin(h, "owner2@example.com");

    const userId = async (email: string) =>
      (await h.db.prepare("select id from users where email = ?").bind(email).first<{ id: string }>())!.id;
    const creatorId = await userId("creator@example.com");
    const ownerTwoId = await userId("owner2@example.com");

    const insertForm = (id: string, ownerId: string) => h.db.prepare(
      "insert into forms (id, owner_id, slug, title, theme_json, settings_json, created_at, updated_at) values (?, ?, ?, 'Pilot', '{}', '{}', ?, ?)"
    ).bind(id, ownerId, id, OLD, OLD).run();
    await insertForm("form-1", creatorId);
    await insertForm("form-2", creatorId);
    await insertForm("form-3", ownerTwoId);

    const insertSubmission = (id: string, formId: string) => h.db.prepare(
      "insert into submissions (id, form_id, answers_json, submitted_at) values (?, ?, '{\"secret\":\"jawaban rahasia\"}', ?)"
    ).bind(id, formId, OLD).run();
    await insertSubmission("sub-1", "form-1");
    await insertSubmission("sub-2", "form-1");
    await insertSubmission("sub-3", "form-2");

    const insertUpload = (id: string, formId: string, submissionId: string | null, size: number, createdAt: number) =>
      h.db.prepare(
        "insert into file_uploads (id, form_id, submission_id, field_id, file_name, size_bytes, storage_key, created_at) values (?, ?, ?, 'file', 'secret-name.pdf', ?, ?, ?)"
      ).bind(id, formId, submissionId, size, `uploads/${id}`, createdAt).run();
    await insertUpload("up-1", "form-1", "sub-1", 100, OLD);   // linked
    await insertUpload("up-2", "form-1", "sub-2", 50, OLD);    // linked
    await insertUpload("up-3", "form-2", null, 20, OLD);       // unclaimed, oldest
    await insertUpload("up-4", "form-2", null, 30, RECENT);    // unclaimed, recent
    await insertUpload("up-5", "form-3", null, 0, 0);          // tombstone after response delete

    const insertDelivery = (id: string, status: string) => h.db.prepare(
      "insert into automation_deliveries (id, form_id, channel, event, target, status, created_at) values (?, 'form-1', 'webhook', 'submitted', 'https://example.invalid/hook', ?, ?)"
    ).bind(id, status, OLD).run();
    await insertDelivery("d-1", "pending");
    await insertDelivery("d-2", "delivered");
    await insertDelivery("d-3", "failed");
    await insertDelivery("d-4", "failed");

    const res = await h.fetch("/api/admin/pilot-usage", { cookie: operator });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      forms: { total: 3, owners: 2 },
      responses: { total: 3 },
      uploads: {
        count: 5,
        bytes: 200,
        linked: { count: 2, bytes: 150 },
        unclaimed: { count: 2, oldestCreatedAt: OLD },
      },
      pendingUploadDeletions: { count: 1 },
      deliveries: { pending: 1, delivered: 1, failed: 2 },
      generatedAt: expect.any(Number),
    });

    const raw = JSON.stringify(res.body);
    for (const leaked of ["example.com", "secret-name.pdf", "jawaban rahasia", "uploads/"]) {
      expect(raw).not.toContain(leaked);
    }

    expect((await h.fetch("/api/admin/pilot-usage", { cookie: creator })).status).toBe(403);
    expect((await h.fetch("/api/admin/pilot-usage", { cookie: respondent })).status).toBe(403);
    expect((await h.fetch("/api/admin/pilot-usage")).status).toBe(401);
  });
});
