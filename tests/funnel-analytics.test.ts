import { describe, expect, it } from "vitest";
import {
  computeFunnelAnalytics,
  type FunnelEventInput,
  type FunnelFieldInput,
} from "@/server/modules/funnel/funnel.service";
import { funnelEventRequestSchema } from "@/shared/schemas/funnel.schema";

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
    ], 1);
    expect(result.completed).toBe(1);
    expect(result.abandoned).toBe(0);
  });

  it("does not count a tab that returned and is still answering as a final exit", () => {
    const result = computeFunnelAnalytics(fields, [
      event("s1", "opened", null, 100),
      event("s1", "started", "f1", 200),
      event("s1", "abandoned", "f1", 300),
      // Came back from the hidden tab and moved on to the next question.
      event("s1", "started", "f2", 400),
    ], 0);

    expect(result.abandoned).toBe(0);
    expect(result.completed).toBe(0);
  });

  it("counts a session as abandoned once it leaves again after returning", () => {
    const result = computeFunnelAnalytics(fields, [
      event("s1", "started", "f1", 100),
      event("s1", "abandoned", "f1", 200),
      event("s1", "started", "f2", 300),
      event("s1", "abandoned", "f2", 400),
    ], 0);

    expect(result.abandoned).toBe(1);
  });

  it("counts unique visitors and dedupes repeated milestones per session", () => {
    const result = computeFunnelAnalytics(fields, [
      event("s1", "opened"),
      event("s1", "opened"),
      event("s1", "started", "f1"),
      event("s1", "submitted"),
      event("s2", "opened"),
      event("s2", "abandoned", "f2"),
    ], 1);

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
    ], 1);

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
    ], 1);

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
    ], 1);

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
    ], 0);

    const second = result.steps[1];
    expect(second?.answered).toBe(1);
    expect(second?.continued).toBe(0);
    expect(second?.dropped).toBe(1);
  });

  it("does not count a skipped optional question as a drop-off", () => {
    // Session 1 skipped the optional "Umur" question (no milestone) and finished.
    // Session 2 skipped it too and left on "Kota".
    const result = computeFunnelAnalytics(fields, [
      event("s1", "started", "f1"),
      event("s1", "started", "f3"),
      event("s1", "submitted"),
      event("s2", "started", "f1"),
      event("s2", "started", "f3"),
      event("s2", "abandoned", "f3"),
    ], 1);

    const [first, second, third] = result.steps;
    expect(second?.answered).toBe(0);
    expect(second?.dropped).toBe(0);

    expect(first?.answered).toBe(2);
    expect(first?.continued).toBe(2);
    expect(first?.dropped).toBe(0);

    expect(third?.answered).toBe(2);
    expect(third?.continued).toBe(1);
    expect(third?.dropped).toBe(1);
  });

  it("attributes a branch that hides a question to the question reached after it", () => {
    // Logic hides "Umur" for session 1 after "Nama" is answered, so the session
    // goes straight to "Kota" and leaves there.
    const result = computeFunnelAnalytics(fields, [
      event("s1", "started", "f1"),
      event("s1", "started", "f3"),
      event("s1", "abandoned", "f3"),
    ], 0);

    const [first, second, third] = result.steps;
    expect(first?.continued).toBe(1);
    expect(first?.dropped).toBe(0);
    expect(second?.answered).toBe(0);
    expect(third?.dropped).toBe(1);
  });

  it("reconciles tracked completions with stored submissions", () => {
    // Three stored responses, one tracked completion: two responses have no
    // tracked session (for example, telemetry was blocked).
    const withGap = computeFunnelAnalytics(fields, [
      event("s1", "started", "f1"),
      event("s1", "submitted"),
    ], 3);
    expect(withGap.submissions).toBe(3);
    expect(withGap.submissionGap).toBe(2);

    // A tracked completion whose response was later deleted gives a negative gap.
    const deleted = computeFunnelAnalytics(fields, [
      event("s1", "submitted"),
      event("s2", "submitted"),
    ], 1);
    expect(deleted.submissionGap).toBe(-1);
  });

  it("rejects a client-sent submitted milestone so it cannot inflate completions", () => {
    const body = { visitorKey: "visitor-test-01" };
    expect(funnelEventRequestSchema.safeParse({ ...body, event: "submitted" }).success).toBe(false);
    for (const event of ["opened", "started", "abandoned"]) {
      expect(funnelEventRequestSchema.safeParse({ ...body, event }).success).toBe(true);
    }
  });

  it("returns empty analytics when nothing was recorded", () => {
    const result = computeFunnelAnalytics(fields, [], 0);
    expect(result.totalVisitors).toBe(0);
    expect(result.opened).toBe(0);
    expect(result.overallConversionRate).toBe(0);
    expect(result.steps).toHaveLength(3);
    expect(result.firstEventAt).toBeNull();
    expect(result.lastEventAt).toBeNull();
    expect(result.submissions).toBe(0);
    expect(result.submissionGap).toBe(0);
  });
});
