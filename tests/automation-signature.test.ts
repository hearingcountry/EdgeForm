import { describe, expect, it } from "vitest";
import {
  DEFAULT_EMAIL_CONFIG,
  DEFAULT_WEBHOOK_CONFIG,
} from "@/shared/schemas/automation.schema";
import {
  buildWebhookHeaders,
  buildWebhookPayload,
  parseWebhookConfig,
  signPayload,
} from "@/server/modules/automation/webhook.service";
import {
  buildAnswerSummary,
  buildMailtoLink,
  formatAnswerValue,
  parseEmailConfig,
  renderEmail,
  renderEmailTemplate,
} from "@/server/modules/automation/email.service";
import type { SubmissionCreatedEvent } from "@/server/common/events/automation-bus";

const sampleEvent: SubmissionCreatedEvent = {
  formId: "form-1",
  submissionId: "sub-1",
  submittedAt: 1_700_000_000_000,
  respondentEmail: "dicky@example.com",
  respondentName: "Dicky",
  answers: {
    "f-name": "Dicky",
    "f-tags": ["Cloudflare", "UX"],
    "f-matrix": { "Baris A": "Setuju" },
  },
  form: {
    id: "form-1",
    slug: "survey-2026",
    title: "Survey 2026",
    webhookJson: "{}",
    emailJson: "{}",
    aiJson: "{}",
  },
};

describe("Webhook config parsing", () => {
  it("falls back to defaults for empty or invalid JSON", () => {
    expect(parseWebhookConfig("{}")).toEqual(DEFAULT_WEBHOOK_CONFIG);
    expect(parseWebhookConfig("not-json")).toEqual(DEFAULT_WEBHOOK_CONFIG);
    expect(parseWebhookConfig("")).toEqual(DEFAULT_WEBHOOK_CONFIG);
  });

  it("parses a valid config with events and secret", () => {
    const parsed = parseWebhookConfig(
      JSON.stringify({
        enabled: true,
        url: "https://hooks.example.com/edge",
        events: ["submission.created", "funnel.completed"],
        secret: "s3cret",
        timeoutMs: 5000,
      })
    );
    expect(parsed.enabled).toBe(true);
    expect(parsed.url).toBe("https://hooks.example.com/edge");
    expect(parsed.events).toContain("funnel.completed");
    expect(parsed.secret).toBe("s3cret");
    expect(parsed.timeoutMs).toBe(5000);
  });

  it("rejects javascript: URLs and falls back to defaults", () => {
    const parsed = parseWebhookConfig(
      JSON.stringify({ url: "javascript:alert(1)" })
    );
    expect(parsed.url).toBe("");
  });
});

describe("Webhook HMAC signing", () => {
  it("produces a stable 64-char hex digest for the same secret and body", async () => {
    const body = JSON.stringify({ hello: "world" });
    const first = await signPayload("top-secret", body);
    const second = await signPayload("top-secret", body);
    expect(first).toBe(second);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
  });

  it("changes when the secret or body changes", async () => {
    const a = await signPayload("secret-a", "body");
    const b = await signPayload("secret-b", "body");
    const c = await signPayload("secret-a", "body-2");
    expect(a).not.toBe(b);
    expect(a).not.toBe(c);
  });

  it("adds the signature header only when a secret is configured", async () => {
    const body = "{}";
    const withoutSecret = await buildWebhookHeaders(
      { ...DEFAULT_WEBHOOK_CONFIG, url: "https://x.test" },
      body
    );
    expect(withoutSecret["X-EdgeForm-Signature"]).toBeUndefined();
    expect(withoutSecret["User-Agent"]).toBe("EdgeForm/1.0");

    const withSecret = await buildWebhookHeaders(
      { ...DEFAULT_WEBHOOK_CONFIG, url: "https://x.test", secret: "abc" },
      body
    );
    expect(withSecret["X-EdgeForm-Signature"]).toBe(
      `sha256=${await signPayload("abc", body)}`
    );
  });
});

describe("Webhook payload builder", () => {
  it("maps answers with labels and includes form/submission metadata", () => {
    const payload = buildWebhookPayload({
      event: sampleEvent,
      fieldLabels: { "f-name": "Nama", "f-tags": "Topik" },
      now: 1_700_000_000_500,
    });
    expect(payload.event).toBe("submission.created");
    expect(payload.form).toEqual({
      id: "form-1",
      slug: "survey-2026",
      title: "Survey 2026",
    });
    expect(payload.submission.id).toBe("sub-1");
    expect(payload.submission.respondentEmail).toBe("dicky@example.com");
    expect(payload.answers["f-name"]).toEqual({ label: "Nama", value: "Dicky" });
    expect(payload.answers["f-tags"]).toEqual({
      label: "Topik",
      value: ["Cloudflare", "UX"],
    });
    expect(payload.timestamp).toBe(1_700_000_000_500);
  });

  it("falls back to the field id when no label is known", () => {
    const payload = buildWebhookPayload({
      event: sampleEvent,
      fieldLabels: {},
      now: 0,
    });
    expect(payload.answers["f-name"]?.label).toBe("f-name");
  });
});

describe("Email config parsing and templating", () => {
  it("falls back to defaults for invalid JSON", () => {
    expect(parseEmailConfig("nope")).toEqual(DEFAULT_EMAIL_CONFIG);
    expect(parseEmailConfig("{}")).toEqual(DEFAULT_EMAIL_CONFIG);
  });

  it("accepts an optional webhook url for the webhook provider", () => {
    const parsed = parseEmailConfig(
      JSON.stringify({
        enabled: true,
        recipientEmail: "owner@example.com",
        provider: "webhook",
        url: "https://hooks.example.com/email",
      })
    );
    expect(parsed.provider).toBe("webhook");
    expect(parsed.url).toBe("https://hooks.example.com/email");
  });

  it("replaces known placeholders and leaves unknown ones intact", () => {
    const rendered = renderEmailTemplate(
      "New response for {formTitle} from {respondentEmail} ({submissionId}) {unknown}",
      {
        formTitle: "Survey 2026",
        respondentEmail: "dicky@example.com",
        submissionId: "sub-1",
      }
    );
    expect(rendered).toBe(
      "New response for Survey 2026 from dicky@example.com (sub-1) {unknown}"
    );
  });

  it("formats scalar, array, and object answer values", () => {
    expect(formatAnswerValue("hello")).toBe("hello");
    expect(formatAnswerValue(["a", "b"])).toBe("a, b");
    expect(formatAnswerValue({ row1: "yes" })).toBe("row1: yes");
    expect(formatAnswerValue(null)).toBe("");
  });

  it("builds an answer summary with a placeholder for empty values", () => {
    const summary = buildAnswerSummary([
      { label: "Nama", value: "Dicky" },
      { label: "Catatan", value: "" },
    ]);
    expect(summary).toContain("- Nama: Dicky");
    expect(summary).toContain("- Catatan: (kosong)");
  });

  it("renders subject and body, including answers when enabled", () => {
    const rendered = renderEmail(
      {
        ...DEFAULT_EMAIL_CONFIG,
        subject: "New response for {formTitle}",
        body: "Halo owner,",
        includeAnswers: true,
      },
      sampleEvent,
      [{ label: "Nama", value: "Dicky" }]
    );
    expect(rendered.subject).toBe("New response for Survey 2026");
    expect(rendered.body).toContain("Halo owner,");
    expect(rendered.body).toContain("- Nama: Dicky");
  });

  it("omits the answer summary when includeAnswers is false", () => {
    const rendered = renderEmail(
      { ...DEFAULT_EMAIL_CONFIG, includeAnswers: false },
      sampleEvent,
      [{ label: "Nama", value: "Dicky" }]
    );
    expect(rendered.body).not.toContain("- Nama: Dicky");
  });

  it("builds a mailto link with encoded subject and body", () => {
    const link = buildMailtoLink({
      recipientEmail: "owner@example.com",
      subject: "Hi there",
      body: "Line one\nLine two",
    });
    expect(link.startsWith("mailto:owner@example.com?")).toBe(true);
    expect(link).toContain("subject=Hi+there");
    expect(link).toContain("Line+one");
  });
});
