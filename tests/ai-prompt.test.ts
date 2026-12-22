import { describe, expect, it } from "vitest";
import {
  buildFormGenerationPrompt,
  buildSummaryPrompt,
  deserializeSummary,
  formatAnswerValue,
  parseAiConfigJson,
  parseGeneratedForm,
} from "@/server/modules/ai/ai.service";
import { AI_FIELD_TYPES } from "@/shared/schemas/ai.schema";
import { DEFAULT_AI_CONFIG } from "@/shared/schemas/automation.schema";

const VALID_JSON = JSON.stringify({
  title: "Coffee Feedback",
  description: "Help us improve",
  fields: [
    {
      type: "single_choice",
      label: "How often do you visit?",
      description: "",
      placeholder: "",
      options: {
        choices: [
          { id: "c1", label: "Daily" },
          { id: "c2", label: "Weekly" },
        ],
      },
      isRequired: true,
    },
    {
      type: "nps",
      label: "How likely are you to recommend us?",
      description: "",
      placeholder: "",
      options: { nps: { min: 0, max: 10, lowLabel: "Not likely", highLabel: "Very likely" } },
      isRequired: false,
    },
  ],
});

describe("AI prompt builders", () => {
  it("lists every valid field type and the requested question count", () => {
    const { system, user } = buildFormGenerationPrompt("A coffee survey", 4);
    for (const type of AI_FIELD_TYPES) {
      expect(system).toContain(type);
    }
    expect(system).toContain("JSON");
    expect(system.toLowerCase()).toContain("no markdown");
    expect(user).toContain("A coffee survey");
    expect(user).toContain("exactly 4");
  });

  it("uses the singular question label when only one is requested", () => {
    const { user } = buildFormGenerationPrompt("Single question", 1);
    expect(user).toContain("exactly 1 question.");
  });

  it("caps summary answers and includes the form title", () => {
    const answers = Array.from({ length: 250 }, (_, i) => ({
      label: `Q${i}`,
      value: `A${i}`,
    }));
    const { system, user } = buildSummaryPrompt("Coffee Feedback", answers);
    expect(system).toContain("400 words");
    expect(user).toContain("Form title: Coffee Feedback");
    expect(user).toContain("200 of 250");
    expect(user).not.toContain("Q240");
  });
});

describe("parseGeneratedForm", () => {
  it("parses clean JSON", () => {
    const parsed = parseGeneratedForm(VALID_JSON);
    expect(parsed.title).toBe("Coffee Feedback");
    expect(parsed.fields).toHaveLength(2);
    expect(parsed.fields[0]?.options.choices?.[0]?.label).toBe("Daily");
  });

  it("parses JSON wrapped in markdown fences", () => {
    const fenced = "```json\n" + VALID_JSON + "\n```";
    const parsed = parseGeneratedForm(fenced);
    expect(parsed.title).toBe("Coffee Feedback");
    expect(parsed.fields).toHaveLength(2);
  });

  it("tolerates leading prose before the JSON object", () => {
    const noisy = `Here is your form:\n${VALID_JSON}\nEnjoy!`;
    const parsed = parseGeneratedForm(noisy);
    expect(parsed.fields).toHaveLength(2);
  });

  it("throws on broken JSON", () => {
    expect(() => parseGeneratedForm("{ not valid json")).toThrow();
    expect(() => parseGeneratedForm("no json here at all")).toThrow();
  });

  it("generates a choice id when the model omits it", () => {
    const raw = JSON.stringify({
      title: "T",
      description: "",
      fields: [
        {
          type: "dropdown",
          label: "Pick one",
          options: { choices: [{ label: "Alpha" }, { id: "", label: "Beta" }] },
        },
      ],
    });
    const parsed = parseGeneratedForm(raw);
    const choices = parsed.fields[0]?.options.choices ?? [];
    expect(choices).toHaveLength(2);
    expect(choices[0]?.id).toBeTruthy();
    expect(choices[1]?.id).toBeTruthy();
  });

  it("drops fields with an unknown type", () => {
    const raw = JSON.stringify({
      title: "T",
      description: "",
      fields: [
        { type: "signature_pad", label: "Signature" },
        { type: "short_text", label: "Your name" },
      ],
    });
    const parsed = parseGeneratedForm(raw);
    expect(parsed.fields).toHaveLength(1);
    expect(parsed.fields[0]?.type).toBe("short_text");
  });
});

describe("parseAiConfigJson", () => {
  it("returns defaults for empty or malformed input", () => {
    expect(parseAiConfigJson("")).toEqual(DEFAULT_AI_CONFIG);
    expect(parseAiConfigJson(null)).toEqual(DEFAULT_AI_CONFIG);
    expect(parseAiConfigJson("{ not json")).toEqual(DEFAULT_AI_CONFIG);
  });

  it("merges stored config over defaults", () => {
    const config = parseAiConfigJson(
      JSON.stringify({ enabled: true, provider: "openai", model: "gpt-4o-mini" })
    );
    expect(config.enabled).toBe(true);
    expect(config.provider).toBe("openai");
    expect(config.model).toBe("gpt-4o-mini");
    expect(config.summarizeAnswers).toBe(DEFAULT_AI_CONFIG.summarizeAnswers);
  });
});

describe("summary helpers", () => {
  it("formats scalar, array, file and matrix answers", () => {
    expect(formatAnswerValue("hello")).toBe("hello");
    expect(formatAnswerValue(7)).toBe("7");
    expect(formatAnswerValue(["a", "b"])).toBe("a, b");
    expect(
      formatAnswerValue({ id: "f1", fileName: "report.pdf", contentType: "", sizeBytes: 1, url: "" })
    ).toBe("report.pdf");
    expect(formatAnswerValue({ Quality: "Good", Price: "Fair" })).toBe(
      "Quality: Good; Price: Fair"
    );
  });

  it("round-trips a serialized summary and falls back for plain text", () => {
    const summary = {
      summary: "Great feedback overall.",
      generatedAt: 1_700_000_000_000,
      provider: "workers-ai",
      model: "@cf/meta/llama",
    };
    const restored = deserializeSummary(JSON.stringify(summary), {
      provider: "auto",
      model: "",
      generatedAt: 0,
    });
    expect(restored).toEqual(summary);

    const legacy = deserializeSummary("plain text summary", {
      provider: "openai",
      model: "gpt-4o-mini",
      generatedAt: 42,
    });
    expect(legacy?.summary).toBe("plain text summary");
    expect(legacy?.provider).toBe("openai");
    expect(legacy?.generatedAt).toBe(42);
  });

  it("returns null when no summary is stored", () => {
    expect(
      deserializeSummary(null, { provider: "auto", model: "", generatedAt: 0 })
    ).toBeNull();
  });
});
