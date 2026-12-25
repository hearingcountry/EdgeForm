import { describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin } from "./harness";
import { instrumentDb, ownerIdFor, seedForms, seedSubmissions } from "./scale-helpers";

const OWNER_A = "owner-a@example.com";
const OWNER_B = "owner-b@example.com";
const DAY_MS = 86_400_000;

describe.each([99, 100, 101])("two owners with %i forms each", (count) => {
  it("lists exact counts per owner within the D1 bound-parameter limit", async () => {
    const harness = await createHarness(`scale-owners-${count}`, {
      ADMIN_EMAILS: `${OWNER_A},${OWNER_B}`,
    });
    const cookieA = await loginAsAdmin(harness, OWNER_A);
    const cookieB = await loginAsAdmin(harness, OWNER_B);
    await seedForms(harness.db, await ownerIdFor(harness.db, OWNER_A), "a", count, 2);
    await seedForms(harness.db, await ownerIdFor(harness.db, OWNER_B), "b", count, 2);
    await seedSubmissions(harness.db, "a", count, 3);
    await seedSubmissions(harness.db, "b", count, 5);

    const stats = instrumentDb(harness.db);

    const listedA = await harness.fetch("/api/forms", { cookie: cookieA });
    expect(listedA.status).toBe(200);
    expect(listedA.body.forms).toHaveLength(count);
    expect(listedA.body.forms.every((f: { id: string }) => f.id.startsWith("a"))).toBe(true);
    expect(
      listedA.body.forms.every(
        (f: { fieldCount: number; submissionCount: number }) =>
          f.fieldCount === 2 && f.submissionCount === 3
      )
    ).toBe(true);
    expect(listedA.body.stats).toMatchObject({ totalForms: count, totalSubmissions: 3 * count });

    const listedB = await harness.fetch("/api/forms", { cookie: cookieB });
    expect(listedB.body.forms).toHaveLength(count);
    expect(listedB.body.forms.every((f: { id: string }) => f.id.startsWith("b"))).toBe(true);
    expect(listedB.body.stats).toMatchObject({ totalForms: count, totalSubmissions: 5 * count });

    // Statements stay constant as forms grow, so the list is not one query per form.
    expect(stats.statements).toBeGreaterThan(0);
    expect(stats.maxBoundValues).toBeLessThanOrEqual(100);
    expect(stats.statements).toBeLessThanOrEqual(12);
  });
});

describe("responses pagination", () => {
  it("returns every response exactly once when timestamps tie, and rejects other owners", async () => {
    const harness = await createHarness("scale-pages", { ADMIN_EMAILS: `${OWNER_A},${OWNER_B}` });
    const cookieA = await loginAsAdmin(harness, OWNER_A);
    const cookieB = await loginAsAdmin(harness, OWNER_B);
    await seedForms(harness.db, await ownerIdFor(harness.db, OWNER_A), "p", 1, 1);
    await seedSubmissions(harness.db, "p", 1, 60, "1700000000000");

    const seen: string[] = [];
    for (const page of [1, 2, 3]) {
      const res = await harness.fetch(`/api/forms/p1/submissions?page=${page}&limit=25`, {
        cookie: cookieA,
      });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ total: 60, totalPages: 3, page, limit: 25 });
      seen.push(...res.body.submissions.map((s: { id: string }) => s.id));
    }
    expect(seen).toHaveLength(60);
    expect(new Set(seen).size).toBe(60);

    const other = await harness.fetch("/api/forms/p1/submissions?page=1&limit=25", {
      cookie: cookieB,
    });
    expect(other.status).toBe(403);
  });
});

describe("analytics time range", () => {
  it("reports all-time totals and a 14-day UTC timeline that covers only recent responses", async () => {
    const harness = await createHarness("scale-analytics", { ADMIN_EMAILS: OWNER_A });
    const cookie = await loginAsAdmin(harness, OWNER_A);
    await seedForms(harness.db, await ownerIdFor(harness.db, OWNER_A), "t", 1, 1);
    const now = Date.now();
    // Responses 1-3 are 30 days old; 4-5 are now.
    await seedSubmissions(
      harness.db,
      "t",
      1,
      5,
      `CASE WHEN s.k <= 3 THEN ${now - 30 * DAY_MS} ELSE ${now} END`
    );

    const res = await harness.fetch("/api/forms/t1/submissions/analytics", { cookie });
    expect(res.status).toBe(200);
    expect(res.body.totalSubmissions).toBe(5);
    expect(res.body.dailyTimeline).toHaveLength(14);
    const timelineTotal = res.body.dailyTimeline.reduce(
      (sum: number, point: { count: number }) => sum + point.count,
      0
    );
    expect(timelineTotal).toBe(2);
    expect(res.body.dailyTimeline.at(-1).date).toBe(new Date(now).toISOString().slice(0, 10));
    expect(res.body.fields[0].totalAnswered).toBe(5);
  });
});
