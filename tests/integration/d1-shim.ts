import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * Minimal in-process D1 shim backed by `node:sqlite`.
 *
 * The official `@cloudflare/vitest-plugin` cannot start `workerd` on this
 * Windows machine, so integration tests drive the Worker directly in Node and
 * inject this shim as the `DB` binding. It implements only the slice of the
 * D1 API that the EdgeForm data layer relies on:
 *
 * - `prepare(sql)` → statement with `.bind(...values)`, `.run()`, `.all()`, `.raw()`, `.first()`
 * - `batch(statements)` → array of results
 * - `exec(sql)` → run raw SQL (used for migrations)
 *
 * Results follow the D1 shape: `{ results, success, meta }`.
 */

export interface D1ResultMeta {
  duration: number;
  size_after: number;
  rows_read: number;
  rows_written: number;
  last_row_id?: number;
  changed_db: boolean;
}

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: D1ResultMeta;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  run(...values: unknown[]): Promise<D1Result>;
  all(...values: unknown[]): Promise<D1Result>;
  first<T = Record<string, unknown>>(...values: unknown[]): Promise<T | null>;
  raw(...values: unknown[]): Promise<unknown[][]>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(
    statements: D1PreparedStatement[]
  ): Promise<D1Result<T>[]>;
  exec(query: string): Promise<{ count: number; duration: number }>;
}

function toSqlValue(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value instanceof Date) return value.getTime();
  if (
    typeof value === "number" ||
    typeof value === "string" ||
    typeof value === "bigint"
  ) {
    return value;
  }
  if (value instanceof Uint8Array) return value;
  return JSON.stringify(value);
}

class D1Statement implements D1PreparedStatement {
  private readonly values: unknown[] = [];

  constructor(
    private readonly db: DatabaseSync,
    private readonly sql: string
  ) {}

  bind(...values: unknown[]): D1PreparedStatement {
    this.values.length = 0;
    this.values.push(...values);
    return this;
  }

  /**
   * `node:sqlite` does not expose a `reader` flag, so a statement is treated
   * as a query when it reports result columns. DML statements report none.
   */
  private isReader(statement: {
    columns?: () => unknown[];
  }): boolean {
    try {
      return statement.columns().length > 0;
    } catch {
      return false;
    }
  }

  private exec(): { rows: Record<string, unknown>[] } {
    const statement = this.db.prepare(this.sql);
    const bound = this.values.map(toSqlValue);
    const rows: Record<string, unknown>[] = [];

    if (this.isReader(statement)) {
      // D1 returns `.all()` rows as objects keyed by column name (duplicate
      // column names collapse, same as SQLite/D1).
      statement.setReturnArrays(false);
      const result = statement.all(...bound);
      for (const row of result) {
        rows.push({ ...(row as Record<string, unknown>) });
      }
    } else {
      statement.run(...bound);
    }

    return { rows };
  }

  /**
   * D1's `.raw()` returns rows as positional arrays, which is what Drizzle's
   * D1 session uses to map fields positionally.
   */
  async raw(...values: unknown[]): Promise<unknown[][]> {
    if (values.length) this.bind(...values);
    const statement = this.db.prepare(this.sql);
    const bound = this.values.map(toSqlValue);
    if (!this.isReader(statement)) {
      statement.run(...bound);
      return [];
    }
    statement.setReturnArrays(true);
    try {
      const result = statement.all(...bound);
      return result.map((row) => Array.from(row as unknown[]));
    } finally {
      statement.setReturnArrays(false);
    }
  }

  async run(...values: unknown[]): Promise<D1Result> {
    if (values.length) this.bind(...values);
    const started = Date.now();
    const { rows } = this.exec();
    return {
      results: rows,
      success: true,
      meta: {
        duration: Date.now() - started,
        size_after: 0,
        rows_read: rows.length,
        rows_written: 0,
        changed_db: true,
      },
    };
  }

  async all(...values: unknown[]): Promise<D1Result> {
    if (values.length) this.bind(...values);
    const started = Date.now();
    const { rows } = this.exec();
    return {
      results: rows,
      success: true,
      meta: {
        duration: Date.now() - started,
        size_after: 0,
        rows_read: rows.length,
        rows_written: 0,
        changed_db: false,
      },
    };
  }

  async first<T = Record<string, unknown>>(
    ...values: unknown[]
  ): Promise<T | null> {
    const result = await this.all(...values);
    return (result.results[0] as T | undefined) ?? null;
  }
}

class SqliteD1Database implements D1Database {
  private readonly db: DatabaseSync;

  constructor(location: string) {
    this.db = new DatabaseSync(location);
    this.db.exec("PRAGMA foreign_keys = ON;");
  }

  prepare(query: string): D1PreparedStatement {
    return new D1Statement(this.db, query);
  }

  async batch<T = Record<string, unknown>>(
    statements: D1PreparedStatement[]
  ): Promise<D1Result<T>[]> {
    const results: D1Result<T>[] = [];
    this.db.exec("BEGIN");
    try {
      for (const statement of statements) {
        results.push((await statement.run()) as D1Result<T>);
      }
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
    return results;
  }

  async exec(query: string): Promise<{ count: number; duration: number }> {
    const started = Date.now();
    this.db.exec(query);
    return { count: 1, duration: Date.now() - started };
  }
}

/**
 * Splits a migration file into individual statements the same way Wrangler
 * does: the `--> statement-breakpoint` markers separate statements.
 */
export function splitMigrationStatements(sql: string): string[] {
  return sql
    .split("--> statement-breakpoint")
    .map((chunk) =>
      chunk
        .split("\n")
        .filter((line) => !line.trim().startsWith("-->"))
        .join("\n")
        .trim()
    )
    .filter((chunk) => chunk.length > 0)
    .map((chunk) => (chunk.endsWith(";") ? chunk : `${chunk};`));
}

/**
 * Creates a fresh on-disk D1-compatible database seeded with the given SQL
 * migration scripts. The file lives in the OS temp directory so tests never
 * touch the developer's local `.wrangler` state.
 */
export function createTestD1Database(
  migrations: Array<{ name: string; queries: string[] }>,
  label = "edgeform"
): D1Database {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edgeform-d1-"));
  const file = path.join(dir, `${label}.sqlite`);
  const db = new SqliteD1Database(file);

  for (const migration of migrations) {
    for (const query of migration.queries) {
      if (!query.trim()) continue;
      db.exec(query);
    }
  }

  return db;
}
