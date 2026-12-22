import { describe, expect, it } from "vitest";
import {
  validateDynamicAnswers,
  validateFieldAnswer,
} from "@/shared/schemas/submission.schema";
import type { FormField } from "@/shared/schemas/form.schema";
import {
  collectUploadIds,
  decodeBase64Payload,
  extractUploadId,
  isContentTypeAccepted,
} from "@/server/modules/uploads/uploads.service";

function field(overrides: Partial<FormField>): FormField {
  return {
    id: "f1",
    position: 0,
    type: "short_text",
    label: "Question",
    description: "",
    placeholder: "",
    options: {},
    validation: { format: "none" },
    isRequired: false,
    logic: { action: "show", conditions: [] },
    pipeFrom: null,
    ...overrides,
  };
}

describe("NPS question validation", () => {
  const npsField = field({
    type: "nps",
    isRequired: true,
    options: { nps: { min: 0, max: 10, lowLabel: "Tidak", highLabel: "Sangat" } },
  });

  it("accepts scores inside the configured range", () => {
    expect(validateFieldAnswer(npsField, 0).ok).toBe(true);
    expect(validateFieldAnswer(npsField, 10).ok).toBe(true);
    expect(validateFieldAnswer(npsField, 7).ok).toBe(true);
  });

  it("rejects scores outside the range and non-integers", () => {
    const tooHigh = validateFieldAnswer(npsField, 11);
    expect(tooHigh.ok).toBe(false);
    if (!tooHigh.ok) expect(tooHigh.error).toMatch(/between 0 and 10/i);

    expect(validateFieldAnswer(npsField, -1).ok).toBe(false);
    expect(validateFieldAnswer(npsField, 5.5).ok).toBe(false);
  });

  it("requires an answer when the question is required", () => {
    const result = validateFieldAnswer(npsField, null);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/required/i);
  });
});

describe("Ranking question validation", () => {
  const rankingField = field({
    type: "ranking",
    isRequired: true,
    options: {
      choices: [
        { id: "c1", label: "Satu" },
        { id: "c2", label: "Dua" },
        { id: "c3", label: "Tiga" },
      ],
    },
  });

  it("accepts a complete ranking without duplicates", () => {
    const result = validateFieldAnswer(rankingField, ["Tiga", "Satu", "Dua"]);
    expect(result.ok).toBe(true);
  });

  it("rejects duplicate entries", () => {
    const result = validateFieldAnswer(rankingField, ["Satu", "Satu", "Dua"]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/only be ranked once/i);
  });

  it("rejects unknown options", () => {
    const result = validateFieldAnswer(rankingField, ["Satu", "Empat", "Dua"]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/invalid/i);
  });

  it("requires every option to be ranked when the question is required", () => {
    const result = validateFieldAnswer(rankingField, ["Satu", "Dua"]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/rank all options/i);
  });
});

describe("Matrix question validation", () => {
  const matrixField = field({
    type: "matrix",
    isRequired: true,
    options: {
      matrix: {
        rows: [
          { id: "r1", label: "Kualitas" },
          { id: "r2", label: "Harga" },
        ],
        columns: [
          { id: "k1", label: "Buruk" },
          { id: "k2", label: "Baik" },
        ],
      },
    },
  });

  it("accepts an answer for every row", () => {
    const result = validateFieldAnswer(matrixField, {
      Kualitas: "Baik",
      Harga: "Buruk",
    });
    expect(result.ok).toBe(true);
  });

  it("rejects unknown rows", () => {
    const result = validateFieldAnswer(matrixField, {
      Kualitas: "Baik",
      mysterious: "Baik",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/rows are invalid/i);
  });

  it("rejects unknown column values", () => {
    const result = validateFieldAnswer(matrixField, { Kualitas: "Sangat Bagus" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/answers are invalid/i);
  });

  it("requires every row to be answered", () => {
    const result = validateFieldAnswer(matrixField, { Kualitas: "Baik" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/every matrix row/i);
  });
});

describe("File upload question validation", () => {
  const uploadField = field({
    type: "file_upload",
    isRequired: true,
    options: { file: { accept: "image/*,application/pdf", maxSizeMb: 5 } },
  });

  const validUpload = {
    id: "u1",
    fileName: "cv.pdf",
    contentType: "application/pdf",
    sizeBytes: 1024,
    url: "/api/uploads/u1",
  };

  it("accepts a well-formed upload reference", () => {
    const result = validateFieldAnswer(uploadField, validUpload);
    expect(result.ok).toBe(true);
  });

  it("rejects an upload that exceeds the size cap", () => {
    const result = validateFieldAnswer(uploadField, {
      ...validUpload,
      sizeBytes: 6 * 1024 * 1024,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/smaller than 5 MB/i);
  });

  it("rejects a malformed upload reference", () => {
    expect(validateFieldAnswer(uploadField, { nope: true }).ok).toBe(false);
    expect(validateFieldAnswer(uploadField, "not-an-object").ok).toBe(false);
  });
});

describe("Upload helpers", () => {
  it("matches MIME types against an accept list with wildcards", () => {
    expect(isContentTypeAccepted("image/png", "image/*,application/pdf")).toBe(true);
    expect(isContentTypeAccepted("application/pdf", "image/*,application/pdf")).toBe(
      true
    );
    expect(isContentTypeAccepted("text/plain", "image/*,application/pdf")).toBe(
      false
    );
    expect(isContentTypeAccepted("anything", "")).toBe(true);
  });

  it("decodes a base64 payload and ignores a data-URL prefix", () => {
    const bytes = decodeBase64Payload("aGVsbG8=");
    expect(Array.from(bytes)).toEqual([104, 101, 108, 108, 111]);

    const withPrefix = decodeBase64Payload("data:text/plain;base64,aGVsbG8=");
    expect(Array.from(withPrefix)).toEqual([104, 101, 108, 108, 111]);
  });

  it("extracts upload ids from answers", () => {
    expect(
      extractUploadId({
        id: "u1",
        fileName: "a.pdf",
        contentType: "application/pdf",
        sizeBytes: 10,
        url: "/api/uploads/u1",
      })
    ).toBe("u1");
    expect(extractUploadId({ id: 42 })).toBeNull();
    expect(extractUploadId("string")).toBeNull();
  });

  it("collects every upload id referenced by the answers", () => {
    const ids = collectUploadIds({
      a: { id: "u1", fileName: "a.pdf", contentType: "", sizeBytes: 1, url: "" },
      b: { id: "u2", fileName: "b.pdf", contentType: "", sizeBytes: 1, url: "" },
      c: "plain text",
    });
    expect(ids.sort()).toEqual(["u1", "u2"]);
  });
});

describe("Dynamic validation across the new field types", () => {
  it("normalises new-type answers into stored entries", () => {
    const fields: FormField[] = [
      field({
        id: "f-nps",
        type: "nps",
        isRequired: true,
        options: { nps: { min: 0, max: 10, lowLabel: "", highLabel: "" } },
      }),
      field({
        id: "f-rank",
        type: "ranking",
        isRequired: true,
        options: {
          choices: [
            { id: "c1", label: "A" },
            { id: "c2", label: "B" },
          ],
        },
      }),
      field({
        id: "f-matrix",
        type: "matrix",
        isRequired: true,
        options: {
          matrix: {
            rows: [{ id: "r1", label: "Row" }],
            columns: [
              { id: "k1", label: "No" },
              { id: "k2", label: "Yes" },
            ],
          },
        },
      }),
    ];

    const result = validateDynamicAnswers(fields, {
      "f-nps": 9,
      "f-rank": ["B", "A"],
      "f-matrix": { Row: "Yes" },
    });

    expect(result.valid).toBe(true);
    expect(result.normalized["f-nps"]?.value).toBe(9);
    expect(result.normalized["f-rank"]?.value).toEqual(["B", "A"]);
    expect(result.normalized["f-matrix"]?.value).toEqual({ Row: "Yes" });
  });
});
