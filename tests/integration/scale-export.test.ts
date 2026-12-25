import { describe, expect, it } from "vitest";
import { createHarness, loginAsAdmin } from "./harness";
import { createDatabase, submissions } from "../../src/server/database";
import { desc, eq } from "drizzle-orm";
import { instrumentDb, ownerIdFor, seedForms, seedSubmissions, type QueryStats } from "./scale-helpers";

/**
 * Synthetic measurement: export completeness and read cost at 0, 100 and 10,000
 * responses. Read cost counts statements and rows returned by the D1 shim; it is
 * not D1's billed `rows_read`. Timings come from this Node run, not from Workers.
 */
const OWNER = "export-owner@example.com";
const SIZES = [0, 100, 10_000];

interface Measurement {
  size: number;
  endpoint: string;
  ms: number;
  exported: number;
  uniqueIds: number;
  statements: number;
  maxBoundValues: number;
  rowsReturned: number;
  bytes: number;
}

const measurements: Measurement[] = [];

function delta(stats: QueryStats, before: QueryStats) {
  return {
    statements: stats.statements - before.statements,
    rowsReturned: stats.rowsReturned - before.rowsReturned,
    maxBoundValues: stats.maxBoundValues,
  };
}

describe.each(SIZES)("export of %i responses", (size) => {
  it("exports every response and reports the read cost", async () => {
    const harness = await createHarness(`scale-export-${size}`, { ADMIN_EMAILS: OWNER });
    const cookie = await loginAsAdmin(harness, OWNER);
    await seedForms(harness.db, await ownerIdFor(harness.db, OWNER), "x", 1, 1);
    if (size > 0) await seedSubmissions(harness.db, "x", 1, size);
    const stats = instrumentDb(harness.db);

    const base = `/api/forms/x1/submissions`;
    const measure = async (endpoint: string, run: () => Promise<{ exported: number; ids?: string[]; bytes: number }>) => {
      const before = { ...stats };
      stats.maxBoundValues = 0;
      const started = performance.now();
      const { exported, ids, bytes } = await run();
      const ms = performance.now() - started;
      const cost = delta(stats, before);
      measurements.push({
        size, endpoint, ms: Math.round(ms), exported,
        uniqueIds: ids ? new Set(ids).size : exported, bytes, ...cost,
      });
      expect(exported).toBe(size);
      if (ids) expect(new Set(ids).size).toBe(size);
      expect(cost.maxBoundValues).toBeLessThanOrEqual(100);
    };

    await measure("csv export", async () => {
      const res = await harness.fetch(`${base}/export?format=csv`, { cookie });
      expect(res.status).toBe(200);
      const lines = (res.body as string).replace(/^\uFEFF/, "").split("\r\n").filter(Boolean);
      const [, ...rows] = lines;
      return {
        exported: rows.length,
        ids: rows.map((line) => line.split(",")[0]!),
        bytes: (res.body as string).length,
      };
    });

    await measure("json export", async () => {
      const res = await harness.fetch(`${base}/export?format=json`, { cookie });
      expect(res.status).toBe(200);
      expect(res.body.totalSubmissions).toBe(size);
      const subs = res.body.submissions as Array<{ id: string }>;
      return {
        exported: subs.length,
        ids: subs.map((s) => s.id),
        bytes: JSON.stringify(res.body).length,
      };
    });

    // Analytics reads the same rows, so its totals must match the export.
    await measure("analytics", async () => {
      const res = await harness.fetch(`${base}/analytics`, { cookie });
      expect(res.status).toBe(200);
      expect(res.body.fields[0].totalAnswered).toBe(size);
      return { exported: res.body.totalSubmissions, bytes: JSON.stringify(res.body).length };
    });
    // Reference: the pre-P08 single unbounded read, to compare cost with the paged export.
    const orm = createDatabase(harness.db);
    await measure("baseline: one unpaged read", async () => {
      const rows = await orm
        .select()
        .from(submissions)
        .where(eq(submissions.formId, "x1"))
        .orderBy(desc(submissions.submittedAt));
      return { exported: rows.length, ids: rows.map((row) => row.id), bytes: JSON.stringify(rows).length };
    });
  }, 120_000);
});

it("keeps every response when timestamps tie across export pages", async () => {
  // 1,200 rows with one timestamp span three 500-row pages; the id cursor must not drop or repeat any.
  const harness = await createHarness("scale-export-ties", { ADMIN_EMAILS: OWNER });
  const cookie = await loginAsAdmin(harness, OWNER);
  await seedForms(harness.db, await ownerIdFor(harness.db, OWNER), "x", 1, 1);
  await seedSubmissions(harness.db, "x", 1, 1_200, "1700000000000");

  const res = await harness.fetch(`/api/forms/x1/submissions/export?format=json`, { cookie });
  const ids = (res.body.submissions as Array<{ id: string }>).map((s) => s.id);
  expect(ids).toHaveLength(1_200);
  expect(new Set(ids).size).toBe(1_200);
}, 60_000);

describe("export measurements", () => {
  it("prints the table", () => {
    console.table(measurements);
    expect(measurements.length).toBe(SIZES.length * 4);
  });
});
