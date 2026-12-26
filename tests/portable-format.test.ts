import { describe, expect, it } from "vitest";
import { BUNDLED_TEMPLATES } from "@/shared/templates";
import { exportFormDetail, prepareImport } from "@/server/modules/portable/portable.format";
import type { FormDetail } from "@/shared/schemas/form.schema";

function baseDoc(fields: unknown[], extra: Record<string, unknown> = {}) {
  return { format: "edgeform-form", version: 1, form: { title: "T", layoutMode: "classic", fields, ...extra } };
}

describe("portable format", () => {
  it("bundles three templates that import with no warnings", () => {
    expect([...BUNDLED_TEMPLATES.keys()]).toEqual(["event-rsvp", "customer-feedback", "lead-intake"]);
    for (const doc of BUNDLED_TEMPLATES.values()) {
      const { report, form } = prepareImport(doc);
      expect(report).toEqual({ compatible: true, issues: [] });
      expect(form).not.toBeNull();
    }
  });

  it("export keeps only design content and drops secrets, identity and asset URLs", () => {
    const detail = {
      id: "form-1",
      ownerId: "owner-1",
      slug: "private-slug",
      title: "Survey",
      description: "",
      layoutMode: "classic",
      theme: { primaryColor: "#000000", coverImageUrl: "https://files.example/cover.png", logoUrl: "https://files.example/logo.png" },
      settings: { hiddenFieldIds: [], hiddenDefaults: {}, webhookUrl: "https://hooks.example/secret", apiKey: "sk-secret" },
      requireGoogleLogin: false,
      status: "published",
      closesAt: 1,
      submissionCount: 3,
      createdAt: 1,
      updatedAt: 2,
      fields: [{ id: "q1", position: 0, type: "short_text", label: "Name", description: "", placeholder: "", options: {}, validation: { format: "none" }, isRequired: false, logic: { action: "show", conditions: [] }, pipeFrom: null, answers: ["Ada"] }],
    } as unknown as FormDetail;

    const doc = exportFormDetail(detail);
    const json = JSON.stringify(doc);
    expect(doc.format).toBe("edgeform-form");
    expect(doc.version).toBe(1);
    expect(Object.keys(doc.form).sort()).toEqual(["description", "fields", "layoutMode", "requireGoogleLogin", "settings", "theme", "title"]);
    expect(json).not.toContain("secret");
    expect(json).not.toContain("sk-");
    expect(json).not.toContain("owner-1");
    expect(json).not.toContain("private-slug");
    expect(json).not.toContain("files.example");
    expect(json).not.toContain("Ada");
    expect(doc.form.fields[0]).not.toHaveProperty("position");
  });

  it("blocks unsupported format, version and unknown field types", () => {
    expect(prepareImport({ format: "other", version: 1, form: {} }).report.issues[0]).toMatchObject({ code: "UNSUPPORTED_FORMAT", severity: "error" });
    expect(prepareImport({ format: "edgeform-form", version: 2, form: {} }).report.issues[0]).toMatchObject({ code: "UNSUPPORTED_VERSION" });

    const result = prepareImport(baseDoc([{ id: "a", type: "signature", label: "Sign" }]));
    expect(result.form).toBeNull();
    expect(result.report.compatible).toBe(false);
    expect(result.report.issues).toEqual([
      expect.objectContaining({ code: "UNKNOWN_FIELD_TYPE", path: "form.fields.0.type", severity: "error" }),
    ]);
  });

  it("rejects duplicate field ids as an invalid document", () => {
    const result = prepareImport(baseDoc([
      { id: "a", type: "short_text", label: "A" },
      { id: "a", type: "short_text", label: "B" },
    ]));
    expect(result.report.compatible).toBe(false);
    expect(result.report.issues[0]).toMatchObject({ code: "INVALID_DOCUMENT", severity: "error" });
  });

  it("warns about dropped keys but still imports", () => {
    const result = prepareImport(baseDoc(
      [{ id: "a", type: "short_text", label: "A", answers: ["x"] }],
      { ownerId: "owner-1", responses: [{ id: "r1" }], settings: { hiddenFieldIds: [], hiddenDefaults: {}, webhookUrl: "https://hooks.example/x" } },
    ));
    expect(result.report.compatible).toBe(true);
    const dropped = result.report.issues.filter((i) => i.code === "DROPPED_KEY").map((i) => i.path);
    expect(dropped).toEqual(expect.arrayContaining(["form.ownerId", "form.responses", "form.settings.webhookUrl", "form.fields.0.answers"]));
    expect(JSON.stringify(result.form)).not.toContain("hooks.example");
  });

  it("remaps field, logic, piping and hidden references to fresh ids and reports unresolved ones", () => {
    const result = prepareImport(baseDoc(
      [
        { id: "name", type: "short_text", label: "Name", isRequired: true },
        {
          id: "detail",
          type: "short_text",
          label: "Hello {name} {ghost}",
          pipeFrom: "name",
          logic: { action: "show", conditions: [{ id: "c1", sourceFieldId: "name", operator: "equals", value: "Ada" }] },
        },
        {
          id: "orphan",
          type: "short_text",
          label: "Orphan",
          pipeFrom: "missing",
          logic: { action: "show", conditions: [{ id: "c2", sourceFieldId: "missing", operator: "is_answered", value: "" }] },
        },
      ],
      { settings: { hiddenFieldIds: ["name", "gone"], hiddenDefaults: { name: "x-{detail}", gone: "y" } } },
    ));
    const form = result.form!;
    const [name, detail, orphan] = form.fields;
    expect(name.id).not.toBe("name");
    expect(detail.pipeFrom).toBe(name.id);
    expect(detail.logic.conditions[0].sourceFieldId).toBe(name.id);
    expect(detail.label).toBe(`Hello {${name.id}} {ghost}`);
    expect(orphan.pipeFrom).toBeNull();
    expect(orphan.logic).toEqual({ action: "show", conditions: [] });
    expect(form.settings.hiddenFieldIds).toEqual([name.id]);
    expect(form.settings.hiddenDefaults).toEqual({ [name.id]: `x-{${detail.id}}` });
    expect(result.report.issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(["UNRESOLVED_REFERENCE"]),
    );
    expect(result.report.issues.filter((i) => i.code === "UNRESOLVED_REFERENCE").map((i) => i.path)).toEqual(
      expect.arrayContaining([
        "form.fields.1.label",
        "form.fields.2.pipeFrom",
        "form.fields.2.logic",
        "form.settings.hiddenFieldIds",
        "form.settings.hiddenDefaults.gone",
      ]),
    );
  });
});
