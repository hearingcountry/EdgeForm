import { describe, expect, it } from "vitest";
import {
  deserializeSummary,
  isSummaryStale,
  serializeSummary,
} from "@/server/modules/ai/ai.service";
import type { AiSummary, AiSummaryCoverage } from "@/shared/schemas/ai.schema";

const coverage: AiSummaryCoverage = {
  responseCount: 3,
  latestSubmittedAt: 1_700_000_300_000,
  sampleSize: 3,
  answerCount: 6,
  fieldLabels: ["Nama", "Kota"],
};

const fallback = { provider: "auto", model: "", generatedAt: 0 };

describe("AI summary staleness", () => {
  it("is fresh while the response count and newest timestamp match the snapshot", () => {
    expect(
      isSummaryStale(coverage, { responseCount: 3, latestSubmittedAt: 1_700_000_300_000 })
    ).toBe(false);
  });

  it("is stale after a response is added", () => {
    expect(
      isSummaryStale(coverage, { responseCount: 4, latestSubmittedAt: 1_700_000_400_000 })
    ).toBe(true);
  });

  it("is stale after a response is deleted", () => {
    expect(
      isSummaryStale(coverage, { responseCount: 2, latestSubmittedAt: 1_700_000_200_000 })
    ).toBe(true);
  });

  it("is stale when a response is replaced so the count holds but the newest changes", () => {
    expect(
      isSummaryStale(coverage, { responseCount: 3, latestSubmittedAt: 1_700_000_400_000 })
    ).toBe(true);
  });

  it("treats a summary without a snapshot as stale", () => {
    expect(
      isSummaryStale(undefined, { responseCount: 0, latestSubmittedAt: null })
    ).toBe(true);
  });

  it("keeps coverage through a serialize and read round-trip", () => {
    const summary: AiSummary = {
      summary: "Ringkasan.",
      generatedAt: 1_700_000_500_000,
      provider: "workers-ai",
      model: "@cf/meta/llama",
      coverage,
    };
    const restored = deserializeSummary(serializeSummary(summary), fallback);
    expect(restored?.coverage).toEqual(coverage);
  });

  it("drops a malformed coverage snapshot so the summary reads as stale", () => {
    const raw = JSON.stringify({
      summary: "Ringkasan.",
      generatedAt: 1,
      provider: "workers-ai",
      model: "m",
      coverage: { responseCount: "tiga" },
    });
    const restored = deserializeSummary(raw, fallback);
    expect(restored?.coverage).toBeUndefined();
    expect(isSummaryStale(restored?.coverage, { responseCount: 0, latestSubmittedAt: null })).toBe(true);
  });
});
