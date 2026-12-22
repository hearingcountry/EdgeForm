import { expect, it } from "vitest";
import { createHarness, loginAsAdmin } from "./harness";

it("preserves smart field references when duplicating a form", async () => {
  const harness = await createHarness("duplicate-form-api");
  const cookie = await loginAsAdmin(harness);
  const created = await harness.fetch("/api/forms", {
    method: "POST",
    cookie,
    body: JSON.stringify({ title: "Smart original" }),
  });
  expect(created.status).toBe(201);
  const sourcePath = `/api/forms/${created.body.form.id}`;
  const fields = await harness.fetch(`${sourcePath}/fields`, {
    method: "PUT",
    cookie,
    body: JSON.stringify({
      fields: [
        { id: "name", type: "short_text", label: "Name", isRequired: true },
        { id: "campaign", type: "short_text", label: "Campaign" },
        { id: "piped", type: "short_text", label: "Piped", pipeFrom: "name" },
        {
          id: "detail",
          type: "short_text",
          label: "Hello {name}",
          description: "Campaign {campaign}",
          isRequired: true,
          logic: {
            action: "show",
            conditions: [{ id: "condition", sourceFieldId: "name", operator: "equals", value: "Ada" }],
          },
        },
      ],
    }),
  });
  expect(fields.status).toBe(200);
  const settings = await harness.fetch(sourcePath, {
    method: "PATCH",
    cookie,
    body: JSON.stringify({
      settings: { hiddenFieldIds: ["campaign", "piped"], hiddenDefaults: { campaign: "web-{name}" } },
    }),
  });
  expect(settings.status).toBe(200);

  const duplicated = await harness.fetch(`${sourcePath}/duplicate`, { method: "POST", cookie });
  expect(duplicated.status).toBe(201);
  const copy = duplicated.body.form;
  expect(copy.status).toBe("draft");
  const [name, campaign, piped, detail] = copy.fields;
  expect(name.id).not.toBe("name");
  expect(copy.settings.hiddenFieldIds).toEqual([campaign.id, piped.id]);
  expect(copy.settings.hiddenDefaults).toEqual({ [campaign.id]: `web-{${name.id}}` });
  expect(piped.pipeFrom).toBe(name.id);
  expect(detail.logic.conditions[0].sourceFieldId).toBe(name.id);
  expect(detail.label).toBe(`Hello {${name.id}}`);
  expect(detail.description).toBe(`Campaign {${campaign.id}}`);

  const published = await harness.fetch(`/api/forms/${copy.id}`, {
    method: "PATCH",
    cookie,
    body: JSON.stringify({ status: "published" }),
  });
  expect(published.status).toBe(200);
  const submit = (answers: Record<string, string>) =>
    harness.fetch(`/api/f/${copy.slug}/submit`, {
      method: "POST",
      body: JSON.stringify({ answers }),
    });
  expect((await submit({ [name.id]: "Ada" })).status).toBe(400);
  expect((await submit({ [name.id]: "Ada", [detail.id]: "Details" })).status).toBe(201);
  expect((await submit({ [name.id]: "Lin" })).status).toBe(201);

  const original = await harness.fetch(sourcePath, { cookie });
  expect(original.body.form.settings.hiddenFieldIds).toEqual(["campaign", "piped"]);
  expect(original.body.form.fields[3].label).toBe("Hello {name}");
});
