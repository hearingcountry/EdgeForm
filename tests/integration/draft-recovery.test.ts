import { describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin } from "./harness";

/** Synthetic data only. Covers draft recovery after a version or account change, and exports of older answers. */

const nameField = { id: "f-nama", type: "short_text", label: "Nama", isRequired: false };
const choiceField = {
  id: "f-pilih", type: "single_choice", label: "Pilih satu", isRequired: false,
  options: { choices: [{ id: "c1", label: "Ya" }, { id: "c2", label: "Tidak" }] },
};

describe("Draft recovery after a version change", () => {
  it("keeps the newer save, rejects the stale draft, and accepts it after a reload", async () => {
    const h = await createHarness("draft-recovery-version");
    const cookie = await loginAsAdmin(h);
    const { body: { form } } = await h.fetch("/api/forms", {
      cookie, method: "POST", body: JSON.stringify({ title: "Draf awal" }),
    });
    const detail = async () => (await h.fetch("/api/forms/" + form.id, { cookie })).body.form;
    await h.fetch("/api/forms/" + form.id + "/fields", {
      cookie, method: "PUT", body: JSON.stringify({ fields: [nameField] }),
    });
    const staleAt = (await detail()).updatedAt;

    // Second tab saves first.
    const tabTwo = await h.fetch("/api/forms/" + form.id, {
      cookie, method: "PATCH", body: JSON.stringify({ title: "Tab dua", expectedUpdatedAt: staleAt }),
    });
    expect(tabTwo.status).toBe(200);

    // First tab still holds the old version and tries to save its draft.
    const draft = { title: "Tab satu", fields: [{ ...nameField, label: "Nama lengkap" }, choiceField] };
    const stale = await h.fetch("/api/forms/" + form.id, {
      cookie, method: "PATCH", body: JSON.stringify({ ...draft, expectedUpdatedAt: staleAt }),
    });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe("FORM_CHANGED");
    const afterConflict = await detail();
    expect(afterConflict).toMatchObject({ title: "Tab dua", updatedAt: tabTwo.body.form.updatedAt });
    expect(afterConflict.fields.map((f: { id: string }) => f.id)).toEqual(["f-nama"]);

    // Recovery: reload the latest version and re-apply the draft on top of it.
    const latest = await detail();
    const retry = await h.fetch("/api/forms/" + form.id, {
      cookie, method: "PATCH", body: JSON.stringify({ ...draft, expectedUpdatedAt: latest.updatedAt }),
    });
    expect(retry.status).toBe(200);
    expect(retry.body.form).toMatchObject({ title: "Tab satu" });
    expect(retry.body.form.fields.map((f: { label: string }) => f.label)).toEqual(["Nama lengkap", "Pilih satu"]);
  });
});

describe("Draft recovery after an account change", () => {
  it("keeps the owner's draft intact when another creator signs in and when the owner signs in again", async () => {
    const h = await createHarness("draft-recovery-account", {
      EDGEFORM_MODE: "hosted", CREATOR_EMAILS: "a@example.com, b@example.com",
    });
    const owner = await loginAsAdmin(h, "a@example.com");
    const { body: { form } } = await h.fetch("/api/forms", {
      cookie: owner, method: "POST", body: JSON.stringify({ title: "Draf pemilik" }),
    });
    await h.fetch("/api/forms/" + form.id + "/fields", {
      cookie: owner, method: "PUT", body: JSON.stringify({ fields: [nameField] }),
    });
    const saved = await h.fetch("/api/forms/" + form.id, {
      cookie: owner, method: "PATCH", body: JSON.stringify({ title: "Draf belum terbit" }),
    });
    expect(saved.status).toBe(200);
    const before = (await h.fetch("/api/forms/" + form.id, { cookie: owner })).body.form;

    // Another creator on the same browser cannot read, save or export the draft.
    const other = await loginAsAdmin(h, "b@example.com");
    const path = "/api/forms/" + form.id;
    expect((await h.fetch(path, { cookie: other })).status).toBe(403);
    expect((await h.fetch(path, { cookie: other, method: "PATCH",
      body: JSON.stringify({ title: "Diambil", expectedUpdatedAt: before.updatedAt }) })).status).toBe(403);
    expect((await h.fetch(path + "/submissions/export", { cookie: other })).status).toBe(403);

    // The owner signs in again and finds the same draft, unchanged.
    const ownerAgain = await loginAsAdmin(h, "a@example.com");
    const after = (await h.fetch(path, { cookie: ownerAgain })).body.form;
    expect(after).toMatchObject({ title: "Draf belum terbit", updatedAt: before.updatedAt });
    expect(after.fields.map((f: { id: string }) => f.id)).toEqual(["f-nama"]);
  });
});

describe("Export after a version change", () => {
  it("exports answers given under an older version with their original field ids", async () => {
    const h = await createHarness("draft-recovery-export");
    const cookie = await loginAsAdmin(h);
    const { body: { form } } = await h.fetch("/api/forms", {
      cookie, method: "POST", body: JSON.stringify({ title: "Versi lama" }),
    });
    const path = "/api/forms/" + form.id;
    await h.fetch(path + "/fields", {
      cookie, method: "PUT", body: JSON.stringify({ fields: [nameField, choiceField] }),
    });
    expect((await h.fetch(path, { cookie, method: "PATCH", body: JSON.stringify({ status: "published" }) })).status).toBe(200);
    const submitted = await h.fetch("/api/f/" + form.slug + "/submit", {
      method: "POST", body: JSON.stringify({ answers: { "f-nama": "Responden Uji", "f-pilih": "Ya" } }),
    });
    expect(submitted.status).toBe(201);

    // Version 2 renames one question and removes the other after it already has responses.
    const v2 = await h.fetch(path + "/fields", {
      cookie, method: "PUT", body: JSON.stringify({ fields: [{ ...nameField, label: "Nama lengkap" }] }),
    });
    expect(v2.status).toBe(200);

    const csv = await h.fetch(path + "/submissions/export?format=csv", { cookie });
    expect(csv.status).toBe(200);
    const [header, row] = String(csv.body).trim().split(/\r?\n/).map((line) => line.split(","));
    expect(row[header.indexOf("Nama lengkap")]).toBe("Responden Uji");
    expect(row[header.indexOf("Pilih satu (Archived)")]).toBe("Ya");

    const json = await h.fetch(path + "/submissions/export?format=json", { cookie });
    expect(json.body.totalSubmissions).toBe(1);
    // JSON keeps the question label as it was when the answer was given.
    expect(json.body.submissions[0].answers).toMatchObject({
      "f-nama": { label: "Nama", value: "Responden Uji" },
      "f-pilih": { label: "Pilih satu", value: "Ya" },
    });
  });
});
