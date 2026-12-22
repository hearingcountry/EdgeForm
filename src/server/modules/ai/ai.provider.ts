import type { AiConfig } from "@/shared/schemas/automation.schema";

/**
 * Minimal provider abstraction for AI features (form generation from a prompt
 * and answer summarization). The Cloudflare Workers AI binding is optional:
 * when it is missing, providers report "unavailable" instead of throwing, and
 * the caller can surface a helpful setup message.
 */

export interface AiCompletionRequest {
  system: string;
  prompt: string;
  maxTokens?: number;
  temperature?: number;
}

export interface AiCompletionResult {
  ok: true;
  text: string;
  provider: string;
  model: string;
}

export interface AiUnavailableResult {
  ok: false;
  reason: string;
  provider: string;
}

export type AiResult = AiCompletionResult | AiUnavailableResult;

export interface AiProviderContext {
  config: AiConfig;
  /** Workers AI binding, when the project has one configured. */
  ai?: Ai;
  /** OpenAI-compatible API key, when the owner configured one. */
  openAiApiKey?: string;
  openAiBaseUrl?: string;
}

export interface Ai {
  run(
    model: string,
    input: { messages: Array<{ role: string; content: string }> }
  ): Promise<unknown>;
}

/**
 * Picks a model that works with the given provider. Kept small and explicit so
 * the UI can show the owner which model will actually run.
 */
export function resolveModel(
  config: AiConfig,
  provider: "workers-ai" | "openai"
): string {
  if (config.model.trim()) return config.model.trim();
  return provider === "openai"
    ? "gpt-4o-mini"
    : "@cf/meta/llama-3-3-70b-instruct-fp8-fast";
}

/**
 * Extracts the assistant text from a Workers AI chat-completion response.
 * The binding returns `{ response: string }` for chat models.
 */
export function extractWorkersAiText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const record = payload as Record<string, unknown>;
  if (typeof record.response === "string") return record.response;
  if (Array.isArray(record.choices)) {
    const first = record.choices[0] as
      | { message?: { content?: unknown }; text?: unknown }
      | undefined;
    if (typeof first?.message?.content === "string") return first.message.content;
    if (typeof first?.text === "string") return first.text;
  }
  return "";
}

/**
 * Calls the OpenAI-compatible chat completions endpoint.
 */
export async function callOpenAiCompatible(
  ctx: AiProviderContext,
  request: AiCompletionRequest
): Promise<AiResult> {
  const apiKey = ctx.openAiApiKey?.trim();
  if (!apiKey) {
    return {
      ok: false,
      reason:
        "Set OPENAI_API_KEY to use the OpenAI-compatible provider, then try again.",
      provider: "openai",
    };
  }

  const baseUrl = (ctx.openAiBaseUrl?.trim() || "https://api.openai.com/v1").replace(
    /\/$/,
    ""
  );
  const model = resolveModel(ctx.config, "openai");

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: request.system },
          { role: "user", content: request.prompt },
        ],
        max_tokens: request.maxTokens ?? 900,
        temperature: request.temperature ?? 0.4,
      }),
    });

    if (!res.ok) {
      return {
        ok: false,
        reason: `The OpenAI-compatible provider returned status ${res.status}. Check the provider configuration and try again.`,
        provider: "openai",
      };
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = payload.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      return {
        ok: false,
        reason: "The AI provider returned an empty response. Try again.",
        provider: "openai",
      };
    }
    return { ok: true, text, provider: "openai", model };
  } catch {
    return {
      ok: false,
      reason: "The OpenAI-compatible provider request failed. Check the provider configuration and try again.",
      provider: "openai",
    };
  }
}

/**
 * Calls the Workers AI binding with the configured model.
 */
export async function callWorkersAi(
  ctx: AiProviderContext,
  request: AiCompletionRequest
): Promise<AiResult> {
  if (!ctx.ai) {
    return {
      ok: false,
      reason:
        "Workers AI is not enabled for this project. Add the AI binding in wrangler.jsonc.",
      provider: "workers-ai",
    };
  }

  const model = resolveModel(ctx.config, "workers-ai");
  try {
    const payload = await ctx.ai.run(model, {
      messages: [
        { role: "system", content: request.system },
        { role: "user", content: request.prompt },
      ],
    });
    const text = extractWorkersAiText(payload);
    if (!text.trim()) {
      return {
        ok: false,
        reason: "The AI provider returned an empty response.",
        provider: "workers-ai",
      };
    }
    return { ok: true, text, provider: "workers-ai", model };
  } catch {
    return {
      ok: false,
      reason: "The Workers AI request failed. Check the selected model and try again.",
      provider: "workers-ai",
    };
  }
}

/**
 * Routes a completion request to the configured provider. `auto` prefers
 * Workers AI (free tier, no API key) and falls back to the OpenAI-compatible
 * endpoint when a key is present.
 */
export async function runCompletion(
  ctx: AiProviderContext,
  request: AiCompletionRequest
): Promise<AiResult> {
  const provider = ctx.config.provider;

  if (provider === "off") {
    return { ok: false, reason: "AI features are disabled.", provider: "off" };
  }

  if (provider === "openai") {
    return callOpenAiCompatible(ctx, request);
  }

  if (provider === "workers-ai") {
    return callWorkersAi(ctx, request);
  }

  if (!ctx.ai && !ctx.openAiApiKey?.trim()) {
    return {
      ok: false,
      reason: "Add an AI binding in wrangler.jsonc or set OPENAI_API_KEY, then try again.",
      provider: "auto",
    };
  }

  const workers = await callWorkersAi(ctx, request);
  if (workers.ok) return workers;

  if (ctx.openAiApiKey?.trim()) {
    return callOpenAiCompatible(ctx, request);
  }

  return workers;
}
