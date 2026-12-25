import { AiRepository } from "./ai.repository";
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from "../../common/exceptions/http.exception";
import {
  aiConfigSchema,
  DEFAULT_AI_CONFIG,
  type AiConfig,
  type AiProvider,
} from "@/shared/schemas/automation.schema";
import {
  AI_FIELD_TYPES,
  aiGeneratedFormSchema,
  aiSummaryCoverageSchema,
  type AiGeneratedForm,
  type AiSummary,
  type AiSummaryCoverage,
  type GenerateFormRequest,
  type SummarizeRequest,
} from "@/shared/schemas/ai.schema";
import {
  runCompletion,
  type Ai,
  type AiProviderContext,
} from "./ai.provider";

/** Maximum number of individual answers fed into a single summary prompt. */
const MAX_SUMMARY_ANSWERS = 200;

/** Maximum number of submissions considered when summarizing "everything". */
const MAX_SUMMARY_SUBMISSIONS = 100;

const CHOICE_TYPES = new Set([
  "single_choice",
  "multiple_choice",
  "dropdown",
  "ranking",
]);

const VALID_TYPES = new Set<string>(AI_FIELD_TYPES);

/**
 * Parses the `forms.ai_json` column into an {@link AiConfig}, falling back to
 * the shared defaults when the column is empty or malformed.
 */
export function parseAiConfigJson(raw: string | null | undefined): AiConfig {
  if (!raw) return { ...DEFAULT_AI_CONFIG };
  try {
    const parsed = aiConfigSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : { ...DEFAULT_AI_CONFIG };
  } catch {
    return { ...DEFAULT_AI_CONFIG };
  }
}

/**
 * Builds the system + user prompts for "generate a form from a description".
 * Kept as a pure function so it can be unit tested without a provider.
 */
export function buildFormGenerationPrompt(
  prompt: string,
  questionCount: number
): { system: string; user: string } {
  const system = [
    "You are EdgeForm's survey designer. You turn a short brief into a draft form.",
    "Reply with a single JSON object and nothing else: no prose, no markdown code fences.",
    "The JSON shape must be exactly:",
    '{"title": string, "description": string, "fields": [{"type": string, "label": string, "description": string, "placeholder": string, "options": {"choices"?: [{"id": string, "label": string}], "rating"?: {"min": number, "max": number, "minLabel": string, "maxLabel": string}, "nps"?: {"min": number, "max": number, "lowLabel": string, "highLabel": string}}, "isRequired": boolean}]}',
    `Each field "type" must be one of: ${AI_FIELD_TYPES.join(", ")}.`,
    'Use "choices" only for single_choice, multiple_choice, dropdown, and ranking.',
    'Use "rating" only for rating, and "nps" only for nps. Omit "options" keys that do not apply.',
    "Every choice needs a unique short string id and a human-readable label.",
    "Write labels and descriptions in the same language as the brief.",
    "Return between 1 and 30 fields.",
  ].join(" ");

  const user = [
    `Brief: ${prompt}`,
    `Create exactly ${questionCount} question${questionCount === 1 ? "" : "s"}.`,
    "Return only the JSON object.",
  ].join("\n");

  return { system, user };
}

/**
 * Builds the system + user prompts for summarizing collected answers. Answers
 * are capped so the prompt cannot explode the token budget.
 */
export function buildSummaryPrompt(
  formTitle: string,
  answers: Array<{ label: string; value: string }>
): { system: string; user: string } {
  const system = [
    "You are a survey analyst for EdgeForm.",
    "Analyze the respondent data and write a concise summary of at most 400 words.",
    "Structure the summary with: main themes, key insights, notable anomalies, and actionable recommendations.",
    "Be concrete and reference the data. Do not invent numbers that are not present.",
  ].join(" ");

  const lines = answers
    .slice(0, MAX_SUMMARY_ANSWERS)
    .map((answer) => `- ${answer.label}: ${answer.value}`);

  const user = [
    `Form title: ${formTitle}`,
    `Collected answers (${lines.length} of ${answers.length}):`,
    lines.length > 0 ? lines.join("\n") : "(no answers yet)",
  ].join("\n");

  return { system, user };
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

/**
 * Normalizes the raw model output before schema validation: choice ids are
 * generated when missing and `options` is reduced to the keys relevant to the
 * field type. Invalid field types are dropped rather than failing the request.
 */
export function normalizeGeneratedForm(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const record = raw as Record<string, unknown>;
  const rawFields = Array.isArray(record.fields) ? record.fields : [];

  const fields = rawFields
    .filter((field): field is Record<string, unknown> => {
      return Boolean(field) && typeof field === "object" && !Array.isArray(field);
    })
    .filter((field) => VALID_TYPES.has(asString(field.type)))
    .map((field) => {
      const type = asString(field.type);
      const rawOptions =
        field.options && typeof field.options === "object" && !Array.isArray(field.options)
          ? (field.options as Record<string, unknown>)
          : {};

      const options: Record<string, unknown> = {};

      if (CHOICE_TYPES.has(type)) {
        const rawChoices = Array.isArray(rawOptions.choices)
          ? rawOptions.choices
          : [];
        options.choices = rawChoices
          .filter(
            (choice): choice is Record<string, unknown> =>
              Boolean(choice) && typeof choice === "object"
          )
          .map((choice) => ({
            id:
              typeof choice.id === "string" && choice.id.trim()
                ? choice.id
                : crypto.randomUUID(),
            label: asString(choice.label).trim(),
          }))
          .filter((choice) => choice.label.length > 0);
      } else if (type === "rating") {
        options.rating =
          rawOptions.rating && typeof rawOptions.rating === "object"
            ? rawOptions.rating
            : {};
      } else if (type === "nps") {
        options.nps =
          rawOptions.nps && typeof rawOptions.nps === "object"
            ? rawOptions.nps
            : {};
      }

      return {
        type,
        label: asString(field.label).trim(),
        description: asString(field.description),
        placeholder: asString(field.placeholder),
        options,
        isRequired: field.isRequired === true,
      };
    })
    .filter((field) => field.label.length > 0);

  return {
    title: asString(record.title).trim(),
    description: asString(record.description),
    fields,
  };
}

/**
 * Extracts and validates a generated form from raw model text. Tolerates
 * markdown fences and leading prose by locating the outermost JSON object.
 */
export function parseGeneratedForm(raw: string): AiGeneratedForm {
  const cleaned = raw
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new BadRequestException(
      "The AI response did not contain a JSON object. Try again or rephrase the brief.",
      { code: "AI_INVALID_OUTPUT" }
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw new BadRequestException(
      "The AI response was not valid JSON. Try again or rephrase the brief.",
      { code: "AI_INVALID_OUTPUT" }
    );
  }

  const parsed = aiGeneratedFormSchema.safeParse(normalizeGeneratedForm(json));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new BadRequestException(
      `The AI response did not match the expected form shape${
        first ? ` (${first.path.join(".") || "root"}: ${first.message})` : ""
      }.`,
      { code: "AI_INVALID_OUTPUT" }
    );
  }
  if (parsed.data.fields.length === 0) {
    throw new BadRequestException(
      "The AI response did not contain any valid questions. Try again or rephrase the brief.",
      { code: "AI_INVALID_OUTPUT" }
    );
  }

  return parsed.data;
}

/** Formats a stored answer value into a single readable line for the prompt. */
export function formatAnswerValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map((item) => String(item)).join(", ");
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.fileName === "string") return record.fileName;
    return Object.entries(record)
      .map(([key, val]) => `${key}: ${String(val)}`)
      .join("; ");
  }
  return String(value);
}

/** Serializes a cached summary for the `forms.ai_summary` text column. */
export function serializeSummary(summary: AiSummary): string {
  return JSON.stringify(summary);
}

/**
 * Reads a cached summary back. Summaries are stored as JSON so provider/model
 * survive a round-trip; legacy plain text is wrapped defensively.
 */
export function deserializeSummary(
  raw: string | null,
  fallback: { provider: string; model: string; generatedAt: number }
): AiSummary | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AiSummary>;
    if (typeof parsed.summary === "string") {
      const coverage = aiSummaryCoverageSchema.safeParse(parsed.coverage);
      return {
        summary: parsed.summary,
        generatedAt: parsed.generatedAt ?? fallback.generatedAt,
        provider: parsed.provider ?? fallback.provider,
        model: parsed.model ?? fallback.model,
        coverage: coverage.success ? coverage.data : undefined,
      };
    }
  } catch {
    // Fall through to legacy plain-text handling.
  }
  return {
    summary: raw,
    generatedAt: fallback.generatedAt,
    provider: fallback.provider,
    model: fallback.model,
  };
}

/**
 * True when the stored responses no longer match the snapshot taken at
 * generation. A summary without a snapshot cannot be checked, so it counts as stale.
 */
export function isSummaryStale(
  coverage: AiSummaryCoverage | undefined,
  current: { responseCount: number; latestSubmittedAt: number | null }
): boolean {
  if (!coverage) return true;
  return (
    coverage.responseCount !== current.responseCount ||
    coverage.latestSubmittedAt !== current.latestSubmittedAt
  );
}

export interface AiProviderBindings {
  ai?: Ai;
  openAiApiKey?: string;
  openAiBaseUrl?: string;
}

export class AiService {
  constructor(
    private readonly repo: AiRepository,
    private readonly bindings: AiProviderBindings
  ) {}

  private async assertOwnedForm(ownerId: string, formId: string) {
    const row = await this.repo.findFormById(formId);
    if (!row) {
      throw new NotFoundException("Form not found.");
    }
    if (row.ownerId !== ownerId) {
      throw new ForbiddenException("You do not have access to this form.");
    }
    return row;
  }

  async getConfig(
    ownerId: string,
    formId: string
  ): Promise<{ config: AiConfig; available: boolean }> {
    const row = await this.assertOwnedForm(ownerId, formId);
    const config = parseAiConfigJson(row.aiJson);
    return {
      config,
      available: this.providerAvailable(config.provider),
    };
  }

  async saveConfig(
    ownerId: string,
    formId: string,
    input: AiConfig
  ): Promise<{ config: AiConfig; available: boolean }> {
    await this.assertOwnedForm(ownerId, formId);
    const config = aiConfigSchema.parse(input);
    await this.repo.saveConfig(formId, JSON.stringify(config));
    return { config, available: this.providerAvailable(config.provider) };
  }

  /**
   * Generates a draft form from a natural-language brief. The draft is never
   * persisted: the owner reviews it in the builder before saving.
   */
  async generateForm(
    ownerId: string,
    formId: string,
    input: GenerateFormRequest
  ): Promise<{ draft: AiGeneratedForm; provider: string; model: string }> {
    const row = await this.assertOwnedForm(ownerId, formId);
    const config = parseAiConfigJson(row.aiJson);

    if (!config.enabled) {
      throw new BadRequestException(
        "AI features are disabled for this form. Enable them in the AI settings first."
      );
    }
    if (config.provider === "off") {
      throw new BadRequestException(
        "The AI provider is set to off. Choose Workers AI or an OpenAI-compatible provider."
      );
    }
    if (!config.generateForms) {
      throw new BadRequestException(
        "Form generation with AI is turned off in this form's AI settings."
      );
    }

    const { system, user } = buildFormGenerationPrompt(
      input.prompt,
      input.questionCount
    );
    const result = await runCompletion(this.context(config), {
      system,
      prompt: user,
      maxTokens: 1400,
      temperature: 0.5,
    });

    if (!result.ok) {
      throw new HttpException(
        503,
        "AI_UNAVAILABLE",
        result.reason
      );
    }

    const draft = parseGeneratedForm(result.text);
    return { draft, provider: result.provider, model: result.model };
  }

  /**
   * Summarizes selected submissions (or the latest batch) and caches the result
   * on the form row.
   */
  async summarize(
    ownerId: string,
    formId: string,
    input: SummarizeRequest
  ): Promise<{ summary: AiSummary }> {
    const row = await this.assertOwnedForm(ownerId, formId);
    const config = parseAiConfigJson(row.aiJson);

    if (!config.enabled) {
      throw new BadRequestException(
        "AI features are disabled for this form. Enable them in the AI settings first."
      );
    }
    if (config.provider === "off") {
      throw new BadRequestException(
        "The AI provider is set to off. Choose Workers AI or an OpenAI-compatible provider."
      );
    }
    if (!config.summarizeAnswers) {
      throw new BadRequestException(
        "Answer summarization is turned off in this form's AI settings."
      );
    }

    const stats = await this.repo.getSubmissionStats(formId);
    const submissionRows =
      input.submissionIds.length > 0
        ? await this.repo.listSubmissionsByIds(formId, input.submissionIds)
        : await this.repo.listRecentSubmissions(formId, MAX_SUMMARY_SUBMISSIONS);

    if (submissionRows.length === 0) {
      throw new BadRequestException(
        "There are no responses to summarize yet."
      );
    }

    const answers = submissionRows
      .flatMap((submission) => parseSubmissionAnswers(submission.answersJson))
      .filter((answer) => answer.value.length > 0)
      .slice(0, MAX_SUMMARY_ANSWERS);

    const { system, user } = buildSummaryPrompt(row.title, answers);
    const result = await runCompletion(this.context(config), {
      system,
      prompt: user,
      maxTokens: 900,
      temperature: 0.3,
    });

    if (!result.ok) {
      throw new HttpException(
        503,
        "AI_UNAVAILABLE",
        result.reason
      );
    }

    const summary: AiSummary = {
      summary: result.text.trim(),
      generatedAt: Date.now(),
      provider: result.provider,
      model: result.model,
      coverage: {
        responseCount: stats.responseCount,
        latestSubmittedAt: stats.latestSubmittedAt,
        sampleSize: submissionRows.length,
        answerCount: answers.length,
        fieldLabels: [...new Set(answers.map((answer) => answer.label))],
      },
    };

    await this.repo.saveSummary(formId, serializeSummary(summary), summary.generatedAt);
    return { summary: { ...summary, stale: false } };
  }

  async getSummary(
    ownerId: string,
    formId: string
  ): Promise<{ summary: AiSummary | null }> {
    const row = await this.assertOwnedForm(ownerId, formId);
    const config = parseAiConfigJson(row.aiJson);
    const stored = deserializeSummary(row.aiSummary, {
      provider: config.provider,
      model: config.model || "",
      generatedAt: row.aiSummaryGeneratedAt ?? 0,
    });
    if (!stored) return { summary: null };
    const current = await this.repo.getSubmissionStats(formId);
    return {
      summary: { ...stored, stale: isSummaryStale(stored.coverage, current) },
    };
  }

  private providerAvailable(provider: AiProvider): boolean {
    const workersAi = Boolean(this.bindings.ai);
    const openAi = Boolean(this.bindings.openAiApiKey?.trim());
    switch (provider) {
      case "auto":
        return workersAi || openAi;
      case "workers-ai":
        return workersAi;
      case "openai":
        return openAi;
      case "off":
        return false;
    }
  }

  private context(config: AiConfig): AiProviderContext {
    return {
      config,
      ai: this.bindings.ai,
      openAiApiKey: this.bindings.openAiApiKey,
      openAiBaseUrl: this.bindings.openAiBaseUrl,
    };
  }
}

/** Parses a stored `answers_json` blob into label/value pairs. */
function parseSubmissionAnswers(
  raw: string
): Array<{ label: string; value: string }> {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return [];
    return Object.values(parsed as Record<string, unknown>)
      .map((entry) => {
        if (!entry || typeof entry !== "object") return null;
        const record = entry as Record<string, unknown>;
        const label = typeof record.label === "string" ? record.label : "";
        if (!label) return null;
        return { label, value: formatAnswerValue(record.value) };
      })
      .filter((item): item is { label: string; value: string } => item !== null);
  } catch {
    return [];
  }
}
