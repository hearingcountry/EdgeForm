import { describe, expect, it } from "vitest";
import {
  computeFunnelAnalytics,
  type FunnelEventInput,
  type FunnelFieldInput,
} from "@/server/modules/funnel/funnel.service";

const fields: FunnelFieldInput[] = [
  { id: "f1", label: "Nama" },
  { id: "f2", label: "Umur" },
  { id: "f3", label: "Kota" },
];

function event(
  sessionKey: string,
  type: FunnelEventInput["event"],
  fieldId: string | null = null,
  createdAt = 1_700_000_000_000
): FunnelEventInput {
  return { sessionKey, event: type, fieldId, createdAt };
}

describe("Funnel analytics aggregation", () => {
  it("counts a returning session as completed even after a hidden-tab beacon", () => {
    const result = computeFunnelAnalytics(fields, [
      event("one", "opened"), event("one", "started", "f1"),
      event("one", "abandoned", "f1"), event("one", "submitted"),
    ]);
    expect(result.completed).toBe(1);
    expect(result.abandoned).toBe(0);
  });

  it("counts unique visitors and dedupes repeated milestones per session", () => {
    const result = computeFunnelAnalytics(fields, [
      event("s1", "opened"),
      event("s1", "opened"),
      event("s1", "started", "f1"),
      event("s1", "submitted"),
      event("s2", "opened"),
      event("s2", "abandoned", "f2"),
    ]);

    expect(result.totalVisitors).toBe(2);
    expect(result.opened).toBe(2);
    expect(result.started).toBe(1);
    expect(result.completed).toBe(1);
    expect(result.abandoned).toBe(1);
  });

  it("computes conversion rates as percentages with one decimal", () => {
    const result = computeFunnelAnalytics(fields, [
      event("s1", "opened"),
      event("s1", "started", "f1"),
      event("s1", "submitted"),
      event("s2", "opened"),
      event("s3", "opened"),
      event("s3", "started", "f1"),
      event("s4", "opened"),
    ]);

    // opened 4, started 2, completed 1
    expect(result.openToStartRate).toBe(50);
    expect(result.startToCompleteRate).toBe(50);
    expect(result.overallConversionRate).toBe(25);
  });

  it("reports the earliest and latest event timestamps", () => {
    const result = computeFunnelAnalytics(fields, [
      event("s1", "opened", null, 200),
      event("s1", "submitted", null, 900),
      event("s2", "opened", null, 500),
    ]);

    expect(result.firstEventAt).toBe(200);
    expect(result.lastEventAt).toBe(900);
  });

  it("derives per-question drop-off from the questions each session reached", () => {
    const result = computeFunnelAnalytics(fields, [
      // Session 1 answered everything.
      event("s1", "started", "f1"),
      event("s1", "started", "f2"),
      event("s1", "started", "f3"),
      event("s1", "submitted"),
      // Session 2 stopped after the first question.
      event("s2", "started", "f1"),
      event("s2", "abandoned", "f1"),
    ]);

    const [first, second, third] = result.steps;

    // Both sessions reached the first question, but the second one stopped
    // there, so it counts as a drop-off.
    expect(first?.answered).toBe(2);
    expect(first?.continued).toBe(1);
    expect(first?.dropped).toBe(1);

    expect(second?.answered).toBe(1);
    expect(second?.continued).toBe(1);
    expect(second?.dropped).toBe(0);

    expect(third?.answered).toBe(1);
    expect(third?.continued).toBe(1);
    expect(third?.dropped).toBe(0);
  });

  it("marks a question as a drop-off point when a session stopped there", () => {
    const result = computeFunnelAnalytics(fields, [
      event("s1", "started", "f1"),
      event("s1", "abandoned", "f2"),
    ]);

    const second = result.steps[1];
    expect(second?.answered).toBe(1);
    expect(second?.continued).toBe(0);
    expect(second?.dropped).toBe(1);
  });

  it("returns empty analytics when nothing was recorded", () => {
    const result = computeFunnelAnalytics(fields, []);
    expect(result.totalVisitors).toBe(0);
    expect(result.opened).toBe(0);
    expect(result.overallConversionRate).toBe(0);
    expect(result.steps).toHaveLength(3);
    expect(result.firstEventAt).toBeNull();
    expect(result.lastEventAt).toBeNull();
  });
});
