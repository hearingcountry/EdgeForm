import { describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin } from "./harness";
import { ownerIdFor, seedForms, seedSubmissions } from "./scale-helpers";

const OWNER = "counts-owner@example.com";
const DAY_MS = 86_400_000;

async function walkResponsePages(
  harness: Awaited<ReturnType<typeof createHarness>>,
  cookie: string,
  formId: string,
  limit: number
) {
  const ids: string[] = [];
  const first = await harness.fetch(`/api/forms/${formId}/submissions?page=1&limit=${limit}`, { cookie });
  expect(first.status).toBe(200);
  const { total, totalPages } = first.body;
  for (let page = 1; page <= totalPages; page++) {
    const res = await harness.fetch(`/api/forms/${formId}/submissions?page=${page}&limit=${limit}`, { cookie });
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(total);
    ids.push(...res.body.submissions.map((s: { id: string }) => s.id));
  }
  return { total, totalPages, ids };
}

describe.each([
  { responses: 50, limit: 25, pages: 2 }, // exact multiple of the page size
  { responses: 51, limit: 25, pages: 3 }, // one extra item on a new page
])("responses list with $responses responses at $limit per page", ({ responses, limit, pages }) => {
  it("walks every page once and the total equals the sum over pages", async () => {
    const harness = await createHarness(`counts-responses-${responses}`, { ADMIN_EMAILS: OWNER });
    const cookie = await loginAsAdmin(harness, OWNER);
    await seedForms(harness.db, await ownerIdFor(harness.db, OWNER), "r", 1, 1);
    // Identical timestamps force the id tiebreaker to decide page boundaries.
    await seedSubmissions(harness.db, "r", 1, responses, "1700000000000");

    const { total, totalPages, ids } = await walkResponsePages(harness, cookie, "r1", limit);
    expect(totalPages).toBe(pages);
    expect(total).toBe(responses);
    expect(ids).toHaveLength(responses);
    expect(new Set(ids).size).toBe(responses);

    const pastEnd = await harness.fetch(`/api/forms/r1/submissions?page=${pages + 1}&limit=${limit}`, { cookie });
    expect(pastEnd.body.submissions).toHaveLength(0);
    expect(pastEnd.body.total).toBe(responses);
  });
});

describe.each([100, 101])("forms list with %i forms", (count) => {
  it("lists every form exactly once and its totals match the responses", async () => {
    const harness = await createHarness(`counts-forms-${count}`, { ADMIN_EMAILS: OWNER });
    const cookie = await loginAsAdmin(harness, OWNER);
    const ownerId = await ownerIdFor(harness.db, OWNER);
    await seedForms(harness.db, ownerId, "f", count, 1);
    await seedSubmissions(harness.db, "f", count, 2);

    // The forms list is not paginated; this checks it returns the full set once.
    const listed = await harness.fetch("/api/forms", { cookie });
    expect(listed.status).toBe(200);
    const ids: string[] = listed.body.forms.map((f: { id: string }) => f.id);
    expect(ids).toHaveLength(count);
    expect(new Set(ids).size).toBe(count);
    expect(listed.body.stats).toMatchObject({ totalForms: count, totalSubmissions: 2 * count });

    const sum = listed.body.forms.reduce(
      (acc: number, f: { submissionCount: number }) => acc + f.submissionCount,
      0
    );
    expect(sum).toBe(listed.body.stats.totalSubmissions);

    const sample = await walkResponsePages(harness, cookie, `f${count}`, 25);
    const listedSample = listed.body.forms.find((f: { id: string }) => f.id === `f${count}`);
    expect(sample.total).toBe(listedSample.submissionCount);
  });
});

describe("analytics 14-day window boundary", () => {
  it("counts only responses from the first UTC day of the window onward", async () => {
    const harness = await createHarness("counts-window", { ADMIN_EMAILS: OWNER });
    const cookie = await loginAsAdmin(harness, OWNER);
    await seedForms(harness.db, await ownerIdFor(harness.db, OWNER), "w", 1, 1);

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const windowStart = today.getTime() - 13 * DAY_MS;
    // One millisecond before the window (outside), one millisecond inside, and one now.
    await seedSubmissions(
      harness.db,
      "w",
      1,
      3,
      `CASE s.k WHEN 1 THEN ${windowStart - 1} WHEN 2 THEN ${windowStart + 1} ELSE ${Date.now()} END`
    );

    const res = await harness.fetch("/api/forms/w1/submissions/analytics", { cookie });
    expect(res.status).toBe(200);
    expect(res.body.totalSubmissions).toBe(3);
    expect(res.body.dailyTimeline).toHaveLength(14);
    expect(res.body.dailyTimeline[0]).toEqual({
      date: new Date(windowStart).toISOString().slice(0, 10),
      count: 1,
    });
    expect(res.body.dailyTimeline.at(-1).date).toBe(today.toISOString().slice(0, 10));
    const timelineTotal = res.body.dailyTimeline.reduce(
      (sum: number, point: { count: number }) => sum + point.count,
      0
    );
    expect(timelineTotal).toBe(2);
  });
});
