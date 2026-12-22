import { describe, expect, it } from "vitest";
import {
  evaluateCondition,
  resolveFieldState,
  resolvePipedText,
  resolveVisibleFields,
} from "@/shared/schemas/logic-engine";
import {
  DEFAULT_FIELD_LOGIC,
  type FormField,
  type LogicCondition,
  type LogicOperator,
} from "@/shared/schemas/form.schema";
import {
  computeFormLogic,
  computeHiddenValues,
  slugifyFieldLabel,
} from "@/client/features/logic/hooks/useFormLogic";

function makeField(partial: Partial<FormField> & { id: string }): FormField {
  return {
    position: 0,
    type: "short_text",
    label: partial.id,
    description: "",
    placeholder: "",
    options: {},
    validation: { format: "none" },
    isRequired: false,
    logic: { ...DEFAULT_FIELD_LOGIC, conditions: [] },
    pipeFrom: null,
    ...partial,
  };
}

function condition(
  sourceFieldId: string,
  operator: LogicOperator,
  value = ""
): LogicCondition {
  return { id: `c-${sourceFieldId}-${operator}`, sourceFieldId, operator, value };
}

describe("evaluateCondition", () => {
  const answers = {
    name: "Dicky",
    track: "Engineering",
    topics: ["Cloudflare", "UX"],
    score: 7,
    empty: "",
  };

  it("matches and rejects string equality", () => {
    expect(evaluateCondition(condition("name", "equals", "Dicky"), answers)).toBe(true);
    expect(evaluateCondition(condition("name", "equals", "Budi"), answers)).toBe(false);
    expect(evaluateCondition(condition("name", "not_equals", "Budi"), answers)).toBe(true);
    expect(evaluateCondition(condition("name", "not_equals", "Dicky"), answers)).toBe(false);
  });

  it("supports contains for text and array answers", () => {
    expect(evaluateCondition(condition("name", "contains", "ick"), answers)).toBe(true);
    expect(evaluateCondition(condition("name", "contains", "zzz"), answers)).toBe(false);
    expect(evaluateCondition(condition("topics", "contains", "UX"), answers)).toBe(true);
    expect(evaluateCondition(condition("topics", "contains", "Design"), answers)).toBe(false);
  });

  it("compares numbers with greater_than and less_than", () => {
    expect(evaluateCondition(condition("score", "greater_than", "5"), answers)).toBe(true);
    expect(evaluateCondition(condition("score", "greater_than", "9"), answers)).toBe(false);
    expect(evaluateCondition(condition("score", "less_than", "9"), answers)).toBe(true);
    expect(evaluateCondition(condition("score", "less_than", "3"), answers)).toBe(false);
  });

  it("handles is_answered and is_not_answered including empty strings", () => {
    expect(evaluateCondition(condition("name", "is_answered"), answers)).toBe(true);
    expect(evaluateCondition(condition("missing", "is_answered"), answers)).toBe(false);
    expect(evaluateCondition(condition("empty", "is_answered"), answers)).toBe(false);
    expect(evaluateCondition(condition("empty", "is_not_answered"), answers)).toBe(true);
    expect(evaluateCondition(condition("topics", "is_answered"), answers)).toBe(true);
    expect(evaluateCondition(condition("name", "is_not_answered"), answers)).toBe(false);
  });
});

describe("resolveFieldState", () => {
  it("keeps a field visible when it has no conditions", () => {
    const field = makeField({ id: "f1" });
    expect(resolveFieldState(field, {})).toEqual({ visible: true, required: false });
  });

  it("show action reveals the field only when every condition matches", () => {
    const field = makeField({
      id: "f2",
      logic: {
        action: "show",
        conditions: [
          condition("track", "equals", "Engineering"),
          condition("score", "greater_than", "5"),
        ],
      },
    });
    expect(resolveFieldState(field, { track: "Engineering", score: 7 }).visible).toBe(true);
    expect(resolveFieldState(field, { track: "Design", score: 7 }).visible).toBe(false);
    expect(resolveFieldState(field, { track: "Engineering", score: 1 }).visible).toBe(false);
  });

  it("hide action inverts the match result", () => {
    const field = makeField({
      id: "f3",
      logic: { action: "hide", conditions: [condition("track", "equals", "Engineering")] },
    });
    expect(resolveFieldState(field, { track: "Engineering" }).visible).toBe(false);
    expect(resolveFieldState(field, { track: "Design" }).visible).toBe(true);
  });

  it("require action keeps the field visible and toggles required on match", () => {
    const field = makeField({
      id: "f4",
      isRequired: false,
      logic: { action: "require", conditions: [condition("track", "equals", "Engineering")] },
    });
    expect(resolveFieldState(field, { track: "Engineering" })).toEqual({
      visible: true,
      required: true,
    });
    expect(resolveFieldState(field, { track: "Design" })).toEqual({
      visible: true,
      required: false,
    });
  });
});

describe("resolveVisibleFields", () => {
  const fields: FormField[] = [
    makeField({ id: "track", label: "Track", type: "single_choice" }),
    makeField({
      id: "stack",
      label: "Which stack?",
      isRequired: false,
      logic: {
        action: "show",
        conditions: [condition("track", "equals", "Engineering")],
      },
    }),
    makeField({
      id: "tools",
      label: "Which tools?",
      isRequired: true,
      logic: { action: "hide", conditions: [condition("track", "equals", "Design")] },
    }),
  ];

  it("filters hidden fields and exposes effectiveRequired", () => {
    const visible = resolveVisibleFields(fields, { track: "Engineering" });
    expect(visible.map((f) => f.id)).toEqual(["track", "stack", "tools"]);
    expect(visible.find((f) => f.id === "stack")?.effectiveRequired).toBe(false);
    expect(visible.find((f) => f.id === "tools")?.effectiveRequired).toBe(true);
  });

  it("drops the conditional field when its condition fails", () => {
    const visible = resolveVisibleFields(fields, { track: "Design" });
    // `stack` (show) is hidden because the condition fails; `tools` (hide) is
    // hidden because its condition matches.
    expect(visible.map((f) => f.id)).toEqual(["track"]);
  });
});

describe("resolvePipedText", () => {
  const fields = [
    makeField({ id: "name", label: "Name" }),
    makeField({ id: "topics", label: "Topics" }),
  ];

  it("replaces placeholders with the respondent's answer", () => {
    expect(resolvePipedText("Halo {name}, apa kabar?", fields, { name: "Dicky" })).toBe(
      "Halo Dicky, apa kabar?"
    );
  });

  it("joins array answers and renders missing answers as empty", () => {
    expect(
      resolvePipedText("Topik: {topics}", fields, { topics: ["UX", "Cloudflare"] })
    ).toBe("Topik: UX, Cloudflare");
    expect(resolvePipedText("Halo {name}!", fields, {})).toBe("Halo !");
  });

  it("leaves unknown placeholders untouched", () => {
    expect(resolvePipedText("Halo {unknown}!", fields, {})).toBe("Halo {unknown}!");
  });
});

describe("slugifyFieldLabel", () => {
  it("converts labels to URL-friendly slugs", () => {
    expect(slugifyFieldLabel("Nama Lengkap")).toBe("nama-lengkap");
    expect(slugifyFieldLabel("Email Bisnis (Utama)")).toBe("email-bisnis-utama");
    expect(slugifyFieldLabel("  Spasi  ")).toBe("spasi");
  });
});

describe("computeHiddenValues", () => {
  const fields = [
    makeField({ id: "email", label: "Email" }),
    makeField({ id: "name", label: "Nama Lengkap" }),
    makeField({ id: "hidden-email", label: "Email Referral" }),
    makeField({ id: "hidden-piped", label: "Dari Nama" }),
  ];
  const settings = {
    hiddenFieldIds: ["hidden-email", "hidden-piped"],
    hiddenDefaults: { "hidden-email": "default@example.com" },
  };

  it("reads hidden values from URL query params (id or slugified label)", () => {
    const hidden = fields.filter((f) => settings.hiddenFieldIds.includes(f.id));
    const values = computeHiddenValues(
      hidden,
      settings as never,
      fields,
      {},
      "?email=from-url@example.com&nama-lengkap=Budi"
    );
    expect(values["hidden-email"]).toBe("default@example.com");
    expect(values["hidden-piped"]).toBe("");
  });

  it("falls back to defaults and resolves pipeFrom values", () => {
    const pipedFields = fields.map((f) =>
      f.id === "hidden-piped" ? { ...f, pipeFrom: "name" } : f
    );
    const hidden = pipedFields.filter((f) =>
      settings.hiddenFieldIds.includes(f.id)
    );
    const values = computeHiddenValues(
      hidden,
      settings as never,
      pipedFields,
      { name: "Dicky" },
      ""
    );
    expect(values["hidden-email"]).toBe("default@example.com");
    expect(values["hidden-piped"]).toBe("Dicky");
  });
});

describe("computeFormLogic", () => {
  const fields = [
    makeField({ id: "email", label: "Email", isRequired: true }),
    makeField({ id: "track", label: "Track", type: "single_choice" }),
    makeField({
      id: "stack",
      label: "Stack",
      logic: {
        action: "show",
        conditions: [condition("track", "equals", "Engineering")],
      },
    }),
    makeField({ id: "utm", label: "UTM Source" }),
  ];
  const settings = {
    hiddenFieldIds: ["utm"],
    hiddenDefaults: { utm: "organic" },
  };

  it("merges hidden values, filters renderable fields and resolves visibility", () => {
    const result = computeFormLogic(
      fields,
      settings as never,
      { track: "Engineering" },
      "?utm=campaign"
    );

    expect(result.hiddenFieldIds.has("utm")).toBe(true);
    expect(result.hiddenFields.map((f) => f.id)).toEqual(["utm"]);
    expect(result.renderableFields.map((f) => f.id)).toEqual([
      "email",
      "track",
      "stack",
    ]);
    expect(result.visibleFields.map((f) => f.id)).toEqual([
      "email",
      "track",
      "stack",
    ]);
    expect(result.mergedAnswers.utm).toBe("campaign");
  });

  it("honours the default when the URL has no matching parameter", () => {
    const result = computeFormLogic(fields, settings as never, {}, "");
    expect(result.mergedAnswers.utm).toBe("organic");
    expect(result.visibleFields.map((f) => f.id)).toEqual(["email", "track"]);
  });
});
