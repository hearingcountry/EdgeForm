import { describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin } from "./harness";
import { useBuilderStore } from "@/client/features/builder/store/useBuilderStore";

describe("Builder revisions", () => {
  it("preserves newer edits and rejects stale publish operations", async () => {
    const h = await createHarness("save-revision");
    const cookie = await loginAsAdmin(h);
    const { body: { form } } = await h.fetch("/api/forms", {
      cookie, method: "POST", body: JSON.stringify({ title: "First" }),
    });
    const get = useBuilderStore.getState;
    get().hydrate(form);
    get().updateMeta({ title: "Second" });
    const snapshot = get().form!;
    get().updateMeta({ title: "Latest" });
    const save = (patch: object) => h.fetch("/api/forms/" + form.id, {
      cookie, method: "PATCH", body: JSON.stringify(patch),
    });
    const result = await save({ title: snapshot.title, expectedUpdatedAt: form.updatedAt,
      status: "published", fields: [{ id: "q", type: "short_text", label: "Name" }] });
    expect(result.status).toBe(200);
    get().markSaved(result.body.form, snapshot);
    expect(get().form?.title).toBe("Latest");
    expect(get().metaDirty).toBe(true);
    expect(get().form?.updatedAt).toBeGreaterThan(form.updatedAt);
    expect((await save({ expectedUpdatedAt: form.updatedAt, title: "Stale" })).status).toBe(409);
    const live = await h.fetch("/api/f/" + form.slug);
    expect(live.body.form.title).toBe("Second");
    expect(live.body.form.fields[0].label).toBe("Name");
    const last = get().form!;
    const latest = await save({ title: last.title, expectedUpdatedAt: last.updatedAt });
    get().markSaved(latest.body.form, last);
    get().reset();
    get().hydrate((await h.fetch("/api/forms/" + form.id, { cookie })).body.form);
    expect(get().form?.title).toBe("Latest");
    expect(get().metaDirty).toBe(false);
    get().reset();
  });

  it("rolls back metadata and status when a field insert fails", async () => {
    const h = await createHarness("save-rollback");
    const cookie = await loginAsAdmin(h);
    const { body: { form } } = await h.fetch("/api/forms", {
      cookie, method: "POST", body: JSON.stringify({ title: "Original" }),
    });
    await h.db.exec("CREATE TRIGGER fail_insert BEFORE INSERT ON fields BEGIN SELECT RAISE(ABORT, 'simulated failure'); END");
    const saved = await h.fetch("/api/forms/" + form.id, {
      cookie, method: "PATCH", body: JSON.stringify({ title: "Changed", status: "published",
        fields: [{ id: "new-field", type: "short_text", label: "Name" }] }),
    });
    expect(saved.status).toBe(500);
    const read = await h.fetch("/api/forms/" + form.id, { cookie });
    expect(read.body.form).toMatchObject({ title: "Original", status: "draft", updatedAt: form.updatedAt });
  });
});

describe("Hosted pilot", () => {
  it("isolates two invited creators and keeps operator integrations private", async () => {
    const h = await createHarness("creators", {
      EDGEFORM_MODE: "hosted", CREATOR_EMAILS: "a@example.com, b@example.com",
    });
    const a = await loginAsAdmin(h, "a@example.com");
    const b = await loginAsAdmin(h, "b@example.com");
    expect((await h.fetch("/api/auth/me", { cookie: a })).body.user.role).toBe("creator");
    const create = (cookie: string) => h.fetch("/api/forms", {
      cookie, method: "POST", body: JSON.stringify({ title: "Pilot" }),
    });
    const { body: { form } } = await create(a);
    const second = await create(b);
    expect(second.status).toBe(201);
    for (const [cookie, owned] of [[a, form], [b, second.body.form]]) {
      const published = await h.fetch("/api/forms/" + owned.id, {
        cookie, method: "PATCH", body: JSON.stringify({ status: "published" }),
      });
      expect(published.status).toBe(200);
      expect((await h.fetch("/api/f/" + owned.slug)).status).toBe(200);
    }
    expect((await h.fetch("/api/forms", { cookie: b })).body.forms).toHaveLength(1);
    const path = "/api/forms/" + form.id;
    for (const suffix of ["", "/submissions", "/submissions/export", "/funnel"]) {
      expect([403, 404]).toContain((await h.fetch(path + suffix, { cookie: b })).status);
    }
    expect((await h.fetch(path, { cookie: a })).status).toBe(200);
    expect((await h.fetch("/api/ai/" + form.id + "/config", { cookie: a })).status).toBe(403);
    expect((await create(await loginAsAdmin(h, "other@example.com"))).status).toBe(403);
  });

  it("rejects creation and duplication above the hosted pilot limit", async () => {
    const h = await createHarness("pilot-limit", { EDGEFORM_MODE: "hosted" });
    const cookie = await loginAsAdmin(h);
    const create = () => h.fetch("/api/forms", {
      cookie, method: "POST", body: JSON.stringify({ title: "Capacity" }),
    });
    const { body: { form } } = await create();
    for (let i = 1; i < 25; i++) {
      expect((await create()).status).toBe(201);
    }
    expect((await create()).status).toBe(409);
    expect((await h.fetch("/api/forms/" + form.id + "/duplicate", { cookie, method: "POST" })).status).toBe(409);
  });

  it("reports incomplete production setup without exposing configuration", async () => {
    const h = await createHarness("setup", { ENVIRONMENT: "production", APP_SECRET: "" });
    expect((await h.fetch("/api/health")).status).toBe(503);
    const missing = await createHarness("missing-schema");
    await missing.db.exec("DROP TABLE automation_deliveries");
    expect((await missing.fetch("/api/health")).status).toBe(503);
  });

  it("ignores stale database grants and hosted invites on self-host", async () => {
    const h = await createHarness("revoked", { CREATOR_EMAILS: "former@example.com" });
    const cookie = await loginAsAdmin(h, "former@example.com");
    await h.db.exec("UPDATE users SET role = 'admin'");
    expect((await h.fetch("/api/forms", { cookie })).status).toBe(403);
  });
});
