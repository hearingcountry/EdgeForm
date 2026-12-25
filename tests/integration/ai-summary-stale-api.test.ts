import { describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin } from "./harness";

/**
 * Summary coverage and staleness through the real Worker. The OpenAI-compatible
 * endpoint is mocked with a fake response; no real provider is called.
 */
describe("AI summary coverage and staleness", () => {
  it("marks a summary stale after a new response and fresh after regenerating", async () => {
    const endpoint = "https://stale-integration.invalid/v1";
    const harness = await createHarness("ai-summary-stale-api", {
      OPENAI_API_KEY: "integration-fake-key",
      OPENAI_BASE_URL: endpoint,
    });
    const cookie = await loginAsAdmin(harness);
    const created = await harness.fetch("/api/forms", {
      method: "POST",
      cookie,
      body: JSON.stringify({ title: "Synthetic stale form" }),
    });
    const form = created.body.form as { id: string; slug: string };
    const formPath = `/api/forms/${form.id}`;
    const aiPath = `/api/ai/${form.id}`;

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

    const submit = (answer: string) =>
      harness.fetch(`/api/f/${form.slug}/submit`, {
        method: "POST",
        body: JSON.stringify({ answers: { improvement: answer } }),
      });
    expect((await submit("More seating")).status).toBe(201);

    const config = await harness.fetch(`${aiPath}/config`, {
      method: "PUT",
      cookie,
      body: JSON.stringify({ enabled: true, provider: "openai" }),
    });
    expect(config.status).toBe(200);

    const realFetch = globalThis.fetch;
    globalThis.fetch = async (input) => {
      if (String(input) !== `${endpoint}/chat/completions`) {
        throw new Error("Unexpected provider request");
      }
      return Response.json({
        choices: [{ message: { content: "Seating came up once." } }],
      });
    };
    try {
      const generated = await harness.fetch(`${aiPath}/summarize`, {
        method: "POST",
        cookie,
        body: JSON.stringify({ submissionIds: [] }),
      });
      expect(generated.status).toBe(200);
      expect(generated.body.summary).toMatchObject({
        stale: false,
        coverage: {
          responseCount: 1,
          sampleSize: 1,
          answerCount: 1,
          fieldLabels: ["What could we improve?"],
        },
      });

      const fresh = await harness.fetch(`${aiPath}/summary`, { cookie });
      expect(fresh.body.summary.stale).toBe(false);

      // A new response changes the data behind the summary.
      expect((await submit("Faster check-in")).status).toBe(201);
      const stale = await harness.fetch(`${aiPath}/summary`, { cookie });
      expect(stale.status).toBe(200);
      expect(stale.body.summary).toMatchObject({
        stale: true,
        coverage: { responseCount: 1 },
      });

      const regenerated = await harness.fetch(`${aiPath}/summarize`, {
        method: "POST",
        cookie,
        body: JSON.stringify({ submissionIds: [] }),
      });
      expect(regenerated.body.summary).toMatchObject({
        stale: false,
        coverage: { responseCount: 2, sampleSize: 2, answerCount: 2 },
      });
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
