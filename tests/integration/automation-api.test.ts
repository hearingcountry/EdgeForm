import { expect, it } from "vitest";
import type { WebhookPayload } from "@/server/modules/automation/webhook.service";
import { createHarness, loginAsAdmin } from "./harness";

it("delivers the selected webhook events after a successful submission", async () => {
  const harness = await createHarness("automation-api");
  const adminCookie = await loginAsAdmin(harness);
  const created = await harness.fetch("/api/forms", {
    method: "POST",
    cookie: adminCookie,
    body: JSON.stringify({ title: "Automation API Test" }),
  });
  expect(created.status).toBe(201);
  const { id, slug } = created.body.form;
  const fieldId = "automation-answer";
  const fields = await harness.fetch(`/api/forms/${id}/fields`, {
    method: "PUT",
    cookie: adminCookie,
    body: JSON.stringify({
      fields: [
        { id: fieldId, type: "short_text", label: "Name", isRequired: true },
      ],
    }),
  });
  expect(fields.status).toBe(200);
  const published = await harness.fetch(`/api/forms/${id}`, {
    method: "PATCH",
    cookie: adminCookie,
    body: JSON.stringify({ status: "published" }),
  });
  expect(published.status).toBe(200);

  const automationPath = `/api/automation/${id}`;
  const webhookUrl = "https://edgeform-webhook.test/events";
  const payloads: WebhookPayload[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    expect(url).toBe(webhookUrl);
    expect(init?.method).toBe("POST");
    payloads.push(JSON.parse(String(init?.body)) as WebhookPayload);
    return new Response(null, { status: 204 });
  };

  try {
    const legacyConfig = await harness.fetch(`${automationPath}/webhook`, {
      method: "PUT",
      cookie: adminCookie,
      body: JSON.stringify({ enabled: true, url: webhookUrl }),
    });
    expect(legacyConfig.status).toBe(200);
    const submitPath = `/api/f/${slug}/submit`;
    const first = await harness.fetch(submitPath, {
      method: "POST",
      body: JSON.stringify({ answers: { [fieldId]: "First" } }),
    });
    expect(first.status).toBe(201);
    expect(payloads.map(({ event }) => event)).toEqual(["submission.created"]);

    const completionConfig = await harness.fetch(`${automationPath}/webhook`, {
      method: "PUT",
      cookie: adminCookie,
      body: JSON.stringify({
        enabled: true,
        url: webhookUrl,
        events: ["funnel.completed", "funnel.completed"],
      }),
    });
    expect(completionConfig.status).toBe(200);

    const invalid = await harness.fetch(submitPath, {
      method: "POST",
      body: JSON.stringify({ answers: {} }),
    });
    expect(invalid.status).toBe(400);
    expect(payloads).toHaveLength(1);

    const second = await harness.fetch(submitPath, {
      method: "POST",
      body: JSON.stringify({ answers: { [fieldId]: "Second" } }),
    });
    expect(second.status).toBe(201);
    expect(payloads).toHaveLength(2);
    expect(payloads[1]).toMatchObject({
      event: "funnel.completed",
      form: { id, slug },
      submission: { id: second.body.submissionId },
      answers: { [fieldId]: { label: "Name", value: "Second" } },
    });

    const log = await harness.fetch(`${automationPath}/deliveries`, {
      cookie: adminCookie,
    });
    expect(log.status).toBe(200);
    expect(log.body.deliveries).toHaveLength(2);
    expect(log.body.deliveries).toEqual(
      expect.arrayContaining(
        ["submission.created", "funnel.completed"].map((event) =>
          expect.objectContaining({
            event,
            status: "delivered",
            statusCode: 204,
            attempts: 1,
          })
        )
      )
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
