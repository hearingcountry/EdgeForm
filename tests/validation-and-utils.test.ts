import { describe, expect, it } from "vitest";
import {
  validateDynamicAnswers,
  validateFieldAnswer,
} from "@/shared/schemas/submission.schema";
import {
  formThemeSchema,
  safeOptionalUrlSchema,
  slugSchema,
  type FormField,
} from "@/shared/schemas/form.schema";
import { buildCsvDocument, escapeCsvCell } from "@/server/common/utils/csv.util";
import { sanitizeReturnPath } from "@/server/common/utils/crypto.util";
import { isEmailAllowlisted } from "@/server/common/guards/optional-auth.guard";
import { getContrastForeground } from "@/client/lib/theme";

const baseFields: FormField[] = [
  {
    id: "f-email",
    position: 0,
    type: "short_text",
    label: "Work email",
    description: "",
    placeholder: "",
    options: {},
    validation: { format: "email", minLength: 5, maxLength: 100 },
    isRequired: true,
  },
  {
    id: "f-track",
    position: 1,
    type: "single_choice",
    label: "Track",
    description: "",
    placeholder: "",
    options: {
      choices: [
        { id: "c1", label: "Design" },
        { id: "c2", label: "Engineering" },
      ],
    },
    validation: { format: "none" },
    isRequired: true,
  },
  {
    id: "f-tags",
    position: 2,
    type: "multiple_choice",
    label: "Topics",
    description: "",
    placeholder: "",
    options: {
      choices: [
        { id: "t1", label: "Cloudflare" },
        { id: "t2", label: "UX" },
      ],
    },
    validation: { format: "none" },
    isRequired: false,
  },
  {
    id: "f-rating",
    position: 3,
    type: "rating",
    label: "Score",
    description: "",
    placeholder: "",
    options: { rating: { min: 1, max: 5, minLabel: "Low", maxLabel: "High" } },
    validation: { format: "none" },
    isRequired: true,
  },
  {
    id: "f-age",
    position: 4,
    type: "number",
    label: "Team size",
    description: "",
    placeholder: "",
    options: {},
    validation: { format: "none", min: 1, max: 500 },
    isRequired: false,
  },
  {
    id: "f-date",
    position: 5,
    type: "date",
    label: "Preferred date",
    description: "",
    placeholder: "",
    options: {},
    validation: { format: "none" },
    isRequired: false,
  },
];

describe("Dynamic answer validation", () => {
  it("accepts valid answers across all field types", () => {
    const res = validateDynamicAnswers(baseFields, {
      "f-email": "dicky@example.com",
      "f-track": "Engineering",
      "f-tags": ["Cloudflare", "UX"],
      "f-rating": 5,
      "f-age": 12,
      "f-date": "2026-12-20",
    });
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual({});
    expect(res.normalized["f-email"]?.value).toBe("dicky@example.com");
    expect(res.normalized["f-rating"]?.value).toBe(5);
  });

  it("rejects missing required fields, bad email, invalid choice, and out-of-range rating", () => {
    const res = validateDynamicAnswers(baseFields, {
      "f-email": "not-an-email",
      "f-track": "Tampered Option",
      "f-rating": 99,
      "f-age": 0,
      "f-date": "20-12-2026",
    });
    expect(res.valid).toBe(false);
    expect(res.errors["f-email"]).toMatch(/valid email/i);
    expect(res.errors["f-track"]).toMatch(/no longer valid/i);
    expect(res.errors["f-rating"]).toMatch(/between 1 and 5/i);
    expect(res.errors["f-age"]).toMatch(/at least 1/i);
    expect(res.errors["f-date"]).toMatch(/YYYY-MM-DD/i);
  });

  it("blocks javascript: URLs in URL-formatted fields and theme URLs", () => {
    const urlField: FormField = {
      id: "f-url",
      position: 0,
      type: "short_text",
      label: "Website",
      description: "",
      placeholder: "",
      options: {},
      validation: { format: "url" },
      isRequired: true,
    };
    const fieldRes = validateFieldAnswer(urlField, "javascript:alert(1)");
    expect(fieldRes.ok).toBe(false);

    expect(safeOptionalUrlSchema.safeParse("javascript:alert(1)").success).toBe(
      false
    );
    expect(safeOptionalUrlSchema.safeParse("https://edgeform.dev").success).toBe(
      true
    );
    expect(formThemeSchema.safeParse({ coverImageUrl: "" }).success).toBe(true);
  });

  it("rejects reserved slugs", () => {
    expect(slugSchema.safeParse("dashboard").success).toBe(false);
    expect(slugSchema.safeParse("api").success).toBe(false);
    expect(slugSchema.safeParse("event-rsvp-2026").success).toBe(true);
  });
});

describe("Security utilities & CSV export", () => {
  it("neutralizes CSV formula injection and properly quotes commas/quotes", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+1+2")).toBe("'+1+2");
    expect(escapeCsvCell('Hello, "EdgeForm"')).toBe('"Hello, ""EdgeForm"""');

    const doc = buildCsvDocument(["Name", "Note"], [["Alice", "=SUM(A1:A2)"]]);
    expect(doc.startsWith("\uFEFFName,Note\r\n")).toBe(true);
    expect(doc).toContain("Alice,'=SUM(A1:A2)");
  });

  it("prevents open redirects in OAuth returnTo paths", () => {
    expect(sanitizeReturnPath("/f/my-survey")).toBe("/f/my-survey");
    expect(sanitizeReturnPath("//evil.com/phish")).toBe("/dashboard");
    expect(sanitizeReturnPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeReturnPath("/api/auth/logout")).toBe("/dashboard");
  });

  it("evaluates ADMIN_EMAILS allowlist case-insensitively", () => {
    const allowlist = " Admin@Example.com , owner@studio.io ";
    expect(isEmailAllowlisted("admin@example.com", allowlist)).toBe(true);
    expect(isEmailAllowlisted("OWNER@STUDIO.IO", allowlist)).toBe(true);
    expect(isEmailAllowlisted("guest@example.com", allowlist)).toBe(false);
    expect(isEmailAllowlisted("admin@example.com", "")).toBe(false);
  });

  it("computes high-contrast foreground color for light and dark theme buttons", () => {
    expect(getContrastForeground("#18181b")).toBe("#ffffff");
    expect(getContrastForeground("#2563eb")).toBe("#ffffff");
    expect(getContrastForeground("#facc15")).toBe("#09090b");
    expect(getContrastForeground("#ffffff")).toBe("#09090b");
  });
});
