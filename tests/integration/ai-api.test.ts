import { describe, expect, it } from "vitest";
import type { Ai } from "@/server/modules/ai/ai.provider";
import { createHarness, loginAsAdmin } from "./harness";

const title = "Synthetic feedback form";
const prompt = "Make a short synthetic feedback form.";

async function setup(envOverrides: Record<string, unknown> = {}) {
  const harness = await createHarness("ai-api", envOverrides);
  const cookie = await loginAsAdmin(harness);
  const created = await harness.fetch("/api/forms", {
    method: "POST",
    cookie,
    body: JSON.stringify({ title }),
  });
  expect(created.status).toBe(201);

  const form = created.body.form as { id: string; slug: string };
  return {
    harness,
    form,
    cookie,
    formPath: `/api/forms/${form.id}`,
    aiPath: `/api/ai/${form.id}`,
  };
}

describe("AI Worker API", () => {
  it("reports the selected provider availability on read and save", async () => {
    const workerCalls: unknown[] = [];
    const ai: Ai = {
      async run(_model, input) {
        workerCalls.push(input);
        return { response: "" };
      },
    };
    const { harness, aiPath, cookie } = await setup({ AI: ai });
    const initial = await harness.fetch(`${aiPath}/config`, { cookie });
    expect(initial.status).toBe(200);
    expect(initial.body).toMatchObject({
      config: { enabled: false, provider: "auto" },
      available: true,
    });

    const disabled = await harness.fetch(`${aiPath}/generate-form`, {
      method: "POST",
      cookie,
      body: JSON.stringify({ prompt }),
    });
    expect(disabled.status).toBe(400);

    const inactive = await harness.fetch(`${aiPath}/config`, {
      method: "PUT",
      cookie,
      body: JSON.stringify({ enabled: true, provider: "off" }),
    });
    expect(inactive.status).toBe(200);
    expect(inactive.body).toMatchObject({
      config: { enabled: true, provider: "off" },
      available: false,
    });
    const offGeneration = await harness.fetch(`${aiPath}/generate-form`, {
      method: "POST",
      cookie,
      body: JSON.stringify({ prompt }),
    });
    expect(offGeneration.status).toBe(400);

    const saved = await harness.fetch(`${aiPath}/config`, {
      method: "PUT",
      cookie,
      body: JSON.stringify({ enabled: true, provider: "openai" }),
    });
    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({
      config: { enabled: true, provider: "openai" },
      available: false,
    });
    const read = await harness.fetch(`${aiPath}/config`, { cookie });
    expect(read.body).toEqual(saved.body);

    const unavailable = await harness.fetch(`${aiPath}/generate-form`, {
      method: "POST",
      cookie,
      body: JSON.stringify({ prompt }),
    });
    expect(unavailable.status).toBe(503);
    expect(unavailable.body.error).toMatchObject({
      code: "AI_UNAVAILABLE",
      message: expect.stringContaining("OPENAI_API_KEY"),
    });
    expect(workerCalls).toHaveLength(0);
  });

  it("generates a reviewable draft without changing the saved form", async () => {
    const workerPrompts: string[] = [];
    let generatedFields: unknown[] = [
      { type: "short_text", label: "What could we improve?", isRequired: true },
    ];
    const ai: Ai = {
      async run(_model, input) {
        workerPrompts.push(input.messages[1]!.content);
        return {
          response: JSON.stringify({ title: "Generated title", fields: generatedFields }),
        };
      },
    };
    const { harness, aiPath, formPath, cookie } = await setup({ AI: ai });
    const savedConfig = await harness.fetch(`${aiPath}/config`, {
      method: "PUT",
      cookie,
      body: JSON.stringify({ enabled: true }),
    });
    expect(savedConfig.status).toBe(200);
    expect(savedConfig.body.available).toBe(true);
    const original = await harness.fetch(formPath, { cookie });
    expect(original.status).toBe(200);
    const generationRequest = {
      method: "POST",
      cookie,
      body: JSON.stringify({ prompt, questionCount: 1 }),
    };
    const response = await harness.fetch(`${aiPath}/generate-form`, generationRequest);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      provider: "workers-ai",
      draft: { title: "Generated title", fields: generatedFields },
    });
    expect(workerPrompts[0]).toContain(prompt);
    expect(workerPrompts[0]).toContain("Create exactly 1 question.");

    generatedFields = [{ type: "unsupported_type", label: "Unsupported" }];
    const invalid = await harness.fetch(`${aiPath}/generate-form`, generationRequest);
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details.code).toBe("AI_INVALID_OUTPUT");

    const persisted = await harness.fetch(formPath, { cookie });
    expect(persisted.body.form).toEqual(original.body.form);
  });

  it("caches a summary and preserves it when the provider returns blank output", async () => {
    const providerPrompts: string[] = [];
    const endpoint = "https://integration.invalid/v1";
    const { harness, form, aiPath, formPath, cookie } = await setup({
      OPENAI_API_KEY: "integration-fake-key",
      OPENAI_BASE_URL: endpoint,
    });
    const fields = await harness.fetch(`${formPath}/fields`, {
      method: "PUT",
      cookie,
      body: JSON.stringify({
        fields: [
          {
            id: "improvement",
            type: "short_text",
            label: "What could we improve?",
            isRequired: true,
          },
        ],
      }),
    });
    expect(fields.status).toBe(200);
    const published = await harness.fetch(formPath, {
      method: "PATCH",
      cookie,
      body: JSON.stringify({ status: "published" }),
    });
    expect(published.status).toBe(200);
    const submit = await harness.fetch(`/api/f/${form.slug}/submit`, {
      method: "POST",
      body: JSON.stringify({ answers: { improvement: "More seating" } }),
    });
    expect(submit.status).toBe(201);
    const config = await harness.fetch(`${aiPath}/config`, {
      method: "PUT",
      cookie,
      body: JSON.stringify({ enabled: true, provider: "openai" }),
    });
    expect(config.status).toBe(200);
    expect(config.body.available).toBe(true);

    const initial = await harness.fetch(`${aiPath}/summary`, { cookie });
    expect(initial.status).toBe(200);
    expect(initial.body.summary).toBeNull();
    const summarizeRequest = {
      method: "POST",
      cookie,
      body: JSON.stringify({ submissionIds: [submit.body.submissionId] }),
    };
    const realFetch = globalThis.fetch;
    let content = "The respondent requested more seating.";
    globalThis.fetch = async (input, init) => {
      if (String(input) !== `${endpoint}/chat/completions`) {
        throw new Error("Unexpected provider request");
      }
      const request = JSON.parse(String(init?.body)) as {
        messages: Array<{ role: string; content: string }>;
      };
      providerPrompts.push(request.messages[1]!.content);
      return Response.json({ choices: [{ message: { content } }] });
    };
    try {
      const generated = await harness.fetch(`${aiPath}/summarize`, summarizeRequest);
      expect(generated.status).toBe(200);
      expect(generated.body.summary).toMatchObject({
        summary: content,
        provider: "openai",
        generatedAt: expect.any(Number),
      });
      expect(providerPrompts).toHaveLength(1);
      expect(providerPrompts[0]).toContain("What could we improve?: More seating");

      const cached = await harness.fetch(`${aiPath}/summary`, { cookie });
      expect(cached.status).toBe(200);
      expect(cached.body).toEqual(generated.body);
      expect(providerPrompts).toHaveLength(1);

      content = "   ";
      const empty = await harness.fetch(`${aiPath}/summarize`, summarizeRequest);
      expect(empty.status).toBe(503);
      expect(empty.body.error.code).toBe("AI_UNAVAILABLE");

      const preserved = await harness.fetch(`${aiPath}/summary`, { cookie });
      expect(preserved.status).toBe(200);
      expect(preserved.body).toEqual(generated.body);
      expect(providerPrompts).toHaveLength(2);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
