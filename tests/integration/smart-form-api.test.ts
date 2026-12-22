import { expect, it } from "vitest";
import { computeFormLogic } from "@/client/features/logic/hooks/useFormLogic";
import { createHarness, loginAsAdmin } from "./harness";

it("uses the player rules when validating and storing public responses", async () => {
  const harness = await createHarness("smart-form-api");
  const cookie = await loginAsAdmin(harness);
  const created = await harness.fetch("/api/forms", {
    method: "POST",
    cookie,
    body: JSON.stringify({ title: "Smart form integration" }),
  });
  expect(created.status).toBe(201);
  const { id, slug } = created.body.form;
  const configured = await harness.fetch(`/api/forms/${id}/fields`, {
    method: "PUT",
    cookie,
    body: JSON.stringify({
      fields: [
        { id: "mode", type: "short_text", label: "Mode", isRequired: true },
        {
          id: "extra",
          type: "short_text",
          label: "Extra",
          isRequired: true,
          logic: {
            action: "show",
            conditions: [{ id: "show-extra", sourceFieldId: "mode", operator: "equals", value: "full" }],
          },
        },
        {
          id: "detail",
          type: "short_text",
          label: "Detail",
          logic: {
            action: "require",
            conditions: [{ id: "require-detail", sourceFieldId: "source", operator: "equals", value: "referral" }],
          },
        },
        { id: "context", type: "short_text", label: "Context", isRequired: true },
        { id: "source", type: "short_text", label: "Campaign Source", isRequired: true },
        { id: "unconfigured", type: "short_text", label: "Optional metadata", isRequired: true },
      ],
    }),
  });
  expect(configured.status).toBe(200);
  const published = await harness.fetch(`/api/forms/${id}`, {
    method: "PATCH",
    cookie,
    body: JSON.stringify({
      status: "published",
      settings: {
        hiddenFieldIds: ["context", "source", "unconfigured"],
        hiddenDefaults: { source: "organic", context: "{source}-{mode}" },
      },
    }),
  });
  expect(published.status).toBe(200);

  const publicForm = await harness.fetch(`/api/f/${slug}`);
  expect(publicForm.status).toBe(200);
  const { fields, settings } = publicForm.body.form;
  const draft = { mode: "brief", extra: "stale draft answer" };
  const player = computeFormLogic(fields, settings, draft, "?campaign-source=referral");
  expect(player.visibleFields.map((field) => [field.id, field.isRequired])).toEqual([
    ["mode", true],
    ["detail", true],
  ]);

  const submit = (answers: Record<string, unknown>) =>
    harness.fetch(`/api/f/${slug}/submit`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    });
  const invalid = await submit(player.mergedAnswers);
  expect(invalid.status).toBe(400);
  expect(invalid.body.error.details.fieldErrors).toEqual({
    detail: "This field is required",
  });

  const withUrlValue = await submit({ ...player.mergedAnswers, detail: "A referral" });
  expect(withUrlValue.status).toBe(201);
  const withDefaults = await submit(draft);
  expect(withDefaults.status).toBe(201);

  const result = await harness.fetch(`/api/forms/${id}/submissions`, { cookie });
  expect(result.status).toBe(200);
  expect(result.body.submissions).toHaveLength(2);
  expect(result.body.submissions).toEqual(expect.arrayContaining([
    expect.objectContaining({
      id: withUrlValue.body.submissionId,
      answers: expect.objectContaining({
        context: expect.objectContaining({ value: "referral-brief" }),
        source: expect.objectContaining({ value: "referral" }),
        unconfigured: expect.objectContaining({ value: null }),
      }),
    }),
    expect.objectContaining({
      id: withDefaults.body.submissionId,
      answers: expect.objectContaining({
        context: expect.objectContaining({ value: "organic-brief" }),
        source: expect.objectContaining({ value: "organic" }),
      }),
    }),
  ]));
  for (const submission of result.body.submissions) {
    expect(submission.answers).not.toHaveProperty("extra");
  }
});
