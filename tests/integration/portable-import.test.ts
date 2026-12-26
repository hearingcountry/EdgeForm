import { beforeAll, describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin } from "./harness";
import type { TestHarness } from "./harness";
import { portableDocumentSchema } from "@/shared/schemas/portable.schema";

let harness: TestHarness;
let cookie: string;

beforeAll(async () => {
  harness = await createHarness("portable-import-api");
  cookie = await loginAsAdmin(harness);
});

async function importBody(body: unknown, dryRun = false) {
  return harness.fetch(`/api/portable/import${dryRun ? "?dryRun=true" : ""}`, {
    method: "POST",
    cookie,
    body: JSON.stringify(body),
  });
}

async function template(id: string, layoutMode?: "classic" | "conversational") {
  const res = await harness.fetch(`/api/portable/templates/${id}`, { cookie });
  expect(res.status).toBe(200);
  const doc = res.body;
  return layoutMode ? { ...doc, form: { ...doc.form, layoutMode } } : doc;
}

async function importTemplate(id: string, layoutMode?: "classic" | "conversational") {
  const doc = await template(id, layoutMode);
  const res = await importBody(doc);
  expect(res.status).toBe(201);
  return { doc, form: res.body.form, report: res.body.report };
}

async function publish(formId: string) {
  const res = await harness.fetch(`/api/forms/${formId}`, {
    method: "PATCH",
    cookie,
    body: JSON.stringify({ status: "published" }),
  });
  expect(res.status).toBe(200);
}

describe("portable export", () => {
  it("exports the design only: no responses, respondent data, owner, slug or status", async () => {
    const created = await harness.fetch("/api/forms", { method: "POST", cookie, body: JSON.stringify({ title: "Export source" }) });
    const formPath = `/api/forms/${created.body.form.id}`;
    await harness.fetch(`${formPath}/fields`, {
      method: "PUT",
      cookie,
      body: JSON.stringify({ fields: [{ id: "q-name", type: "short_text", label: "Name", isRequired: true }] }),
    });
    await publish(created.body.form.id);
    const submitted = await harness.fetch(`/api/f/${created.body.form.slug}/submit`, {
      method: "POST",
      body: JSON.stringify({ answers: { "q-name": "Secret answer 42" } }),
    });
    expect(submitted.status).toBe(201);

    const exported = await harness.fetch(`/api/portable/forms/${created.body.form.id}/export`, { cookie });
    expect(exported.status).toBe(200);
    const json = JSON.stringify(exported.body);
    expect(portableDocumentSchema.safeParse(exported.body).success).toBe(true);
    expect(json).not.toContain("Secret answer 42");
    expect(json).not.toContain(created.body.form.id);
    expect(json).not.toContain(created.body.form.slug);
    expect(json).not.toContain("ownerId");
    expect(json).not.toContain("submissionCount");
    expect(exported.body.form.fields[0].label).toBe("Name");
  });

  it("refuses to export a form owned by another user", async () => {
    const created = await harness.fetch("/api/forms", { method: "POST", cookie, body: JSON.stringify({ title: "Mine" }) });
    const other = await loginAsAdmin(harness, "other-owner@example.com");
    const res = await harness.fetch(`/api/portable/forms/${created.body.form.id}/export`, { cookie: other });
    expect(res.status).toBe(403);
  });
});

describe("portable templates", () => {
  it("lists three bundled templates and returns each as a version 1 document", async () => {
    const list = await harness.fetch("/api/portable/templates", { cookie });
    expect(list.body.templates.map((t: { id: string }) => t.id)).toEqual(["event-rsvp", "customer-feedback", "lead-intake"]);
    const missing = await harness.fetch("/api/portable/templates/nope", { cookie });
    expect(missing.status).toBe(404);
    for (const { id } of list.body.templates) {
      const doc = await harness.fetch(`/api/portable/templates/${id}`, { cookie });
      expect(portableDocumentSchema.safeParse(doc.body).success).toBe(true);
    }
  });

  it.each(["event-rsvp", "customer-feedback", "lead-intake"])(
    "imports %s as a draft with every field, logic and piping reference remapped",
    async (id) => {
      const { doc, form, report } = await importTemplate(id);
      expect(report).toEqual({ compatible: true, issues: [] });
      expect(form.status).toBe("draft");
      expect(form.ownerId).toBeTruthy();

      const newIds = new Set(form.fields.map((field: { id: string }) => field.id));
      const originalIds = doc.form.fields.map((field: { id: string }) => field.id);
      for (const original of originalIds) expect(newIds.has(original)).toBe(false);

      const refs: string[] = [...form.settings.hiddenFieldIds];
      for (const field of form.fields) {
        if (field.pipeFrom) refs.push(field.pipeFrom);
        for (const condition of field.logic.conditions) refs.push(condition.sourceFieldId);
        for (const match of `${field.label} ${field.description}`.matchAll(/\{([^}]+)\}/g)) refs.push(match[1]);
      }
      for (const value of Object.values(form.settings.hiddenDefaults) as string[]) {
        for (const match of value.matchAll(/\{([^}]+)\}/g)) refs.push(match[1]);
      }
      expect(refs.length).toBeGreaterThan(0);
      for (const ref of refs) expect(newIds.has(ref)).toBe(true);
    }
  );

  it("leaves the template's own content intact and the draft visible only to its owner", async () => {
    const { form } = await importTemplate("lead-intake");
    const detail = await harness.fetch(`/api/forms/${form.id}`, { cookie });
    expect(detail.body.form.title).toBe("Sales lead intake");
    expect(detail.body.form.settings.hiddenFieldIds).toEqual([form.fields.find((f: { label: string }) => f.label === "Source").id]);
    const anonymous = await harness.fetch(`/api/f/${form.slug}`);
    expect(anonymous.status).toBe(404);
  });

  it("round-trips an exported form back into a draft with references still resolved", async () => {
    const { form } = await importTemplate("event-rsvp");
    const exported = await harness.fetch(`/api/portable/forms/${form.id}/export`, { cookie });
    const reimported = await importBody(exported.body);
    expect(reimported.status).toBe(201);
    expect(reimported.body.report.issues).toEqual([]);
    const copy = reimported.body.form;
    const ids = new Set(copy.fields.map((f: { id: string }) => f.id));
    const attending = copy.fields.find((f: { label: string }) => f.label.startsWith("Will you attend"));
    expect(attending.label).toBe(`Will you attend, {${copy.fields[0].id}}?`);
    expect(ids.has(copy.fields[2].logic.conditions[0].sourceFieldId)).toBe(true);
    expect(copy.fields[2].logic.conditions[0].sourceFieldId).toBe(attending.id);
  });
});

describe("portable compatibility report", () => {
  it("returns a report without creating a form for a dry run", async () => {
    const before = (await harness.fetch("/api/forms", { cookie })).body.forms.length;
    const doc = await template("customer-feedback");
    const res = await importBody({ ...doc, ownerId: "someone-else", form: { ...doc.form, responses: [] } }, true);
    expect(res.status).toBe(200);
    expect(res.body.form).toBeNull();
    expect(res.body.report.compatible).toBe(true);
    expect(res.body.report.issues.map((i: { code: string }) => i.code)).toEqual(["DROPPED_KEY", "DROPPED_KEY"]);
    expect((await harness.fetch("/api/forms", { cookie })).body.forms.length).toBe(before);
  });

  it.each([
    ["unsupported format", { format: "other-tool", version: 1, form: {} }, "UNSUPPORTED_FORMAT"],
    ["unsupported version", { format: "edgeform-form", version: 2, form: {} }, "UNSUPPORTED_VERSION"],
    [
      "unknown field type",
      { format: "edgeform-form", version: 1, form: { title: "X", layoutMode: "classic", fields: [{ id: "a", type: "signature", label: "Sign" }] } },
      "UNKNOWN_FIELD_TYPE",
    ],
  ])("rejects %s with 422 and a report, creating nothing", async (_name, body, code) => {
    const before = (await harness.fetch("/api/forms", { cookie })).body.forms.length;
    const res = await importBody(body);
    expect(res.status).toBe(422);
    expect(res.body.form).toBeNull();
    expect(res.body.report.compatible).toBe(false);
    expect(res.body.report.issues[0].code).toBe(code);
    expect((await harness.fetch("/api/forms", { cookie })).body.forms.length).toBe(before);
  });

  it("requires an admin or creator session", async () => {
    const res = await harness.fetch("/api/portable/templates");
    expect(res.status).toBe(401);
  });
});

describe("imported forms in both player modes", () => {
  it.each(["classic", "conversational"] as const)("evaluates logic and validates submissions in %s mode", async (layoutMode) => {
    const { form } = await importTemplate("event-rsvp", layoutMode);
    const [name, attending, dietary] = form.fields;
    expect(form.layoutMode).toBe(layoutMode);
    await publish(form.id);

    const player = await harness.fetch(`/api/f/${form.slug}`);
    expect(player.status).toBe(200);
    expect(player.body.form.layoutMode).toBe(layoutMode);
    expect(player.body.form.fields.map((f: { id: string }) => f.id)).toEqual([name.id, attending.id, dietary.id]);
    expect(player.body.form.fields[1].label).toBe(`Will you attend, {${name.id}}?`);

    const evaluate = (answers: Record<string, string>) =>
      harness.fetch("/api/logic/evaluate", { method: "POST", cookie, body: JSON.stringify({ formId: form.id, answers }) });
    expect((await evaluate({ [attending.id]: "Yes" })).body.visibleFieldIds).toContain(dietary.id);
    expect((await evaluate({ [attending.id]: "No" })).body.visibleFieldIds).not.toContain(dietary.id);

    const submit = (answers: Record<string, string>) =>
      harness.fetch(`/api/f/${form.slug}/submit`, { method: "POST", body: JSON.stringify({ answers }) });
    expect((await submit({ [name.id]: "Ada", [attending.id]: "No" })).status).toBe(201);
    expect((await submit({ [name.id]: "Ada", [attending.id]: "Yes" })).status).toBe(400);
    expect((await submit({ [name.id]: "Ada", [attending.id]: "Yes", [dietary.id]: "Vegan" })).status).toBe(201);
  });

  it.each(["classic", "conversational"] as const)("applies required-when rules from customer-feedback in %s mode", async (layoutMode) => {
    const { form } = await importTemplate("customer-feedback", layoutMode);
    const [name, rating, wrong] = form.fields;
    await publish(form.id);
    const player = await harness.fetch(`/api/f/${form.slug}`);
    expect(player.body.form.layoutMode).toBe(layoutMode);

    const submit = (answers: Record<string, unknown>) =>
      harness.fetch(`/api/f/${form.slug}/submit`, { method: "POST", body: JSON.stringify({ answers }) });
    expect((await submit({ [name.id]: "Ada", [rating.id]: 2 })).status).toBe(400);
    expect((await submit({ [name.id]: "Ada", [rating.id]: 2, [wrong.id]: "Slow delivery" })).status).toBe(201);
    expect((await submit({ [name.id]: "Lin", [rating.id]: 5 })).status).toBe(201);
  });
});
