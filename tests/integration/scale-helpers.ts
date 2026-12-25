import type { D1Database } from "./d1-shim";

export interface QueryStats {
  statements: number;
  maxBoundValues: number;
  rowsReturned: number;
}

/**
 * Counts statements, the largest bound-parameter list and returned rows that
 * pass through the D1 shim. `rowsReturned` is a proxy for D1 `rows_read`, not
 * the billed figure. Install once per harness and diff snapshots per request.
 */
export function instrumentDb(db: D1Database): QueryStats {
  const stats: QueryStats = { statements: 0, maxBoundValues: 0, rowsReturned: 0 };
  const prepare = db.prepare.bind(db);
  db.prepare = (query: string) => {
    const statement = prepare(query);
    stats.statements += 1;
    const bind = statement.bind.bind(statement);
    const all = statement.all.bind(statement);
    const raw = statement.raw.bind(statement);
    statement.bind = (...values: unknown[]) => {
      stats.maxBoundValues = Math.max(stats.maxBoundValues, values.length);
      return bind(...values);
    };
    statement.all = async (...values: unknown[]) => {
      const result = await all(...values);
      stats.rowsReturned += result.results.length;
      return result;
    };
    statement.raw = async (...values: unknown[]) => {
      const rows = await raw(...values);
      stats.rowsReturned += rows.length;
      return rows;
    };
    return statement;
  };
  return stats;
}

export async function ownerIdFor(db: D1Database, email: string): Promise<string> {
  const row = await db
    .prepare("SELECT id FROM users WHERE email = ?")
    .bind(email)
    .first<{ id: string }>();
  if (!row) throw new Error(`No user for ${email}`);
  return row.id;
}

/** Seeds forms `${prefix}1..${count}` owned by `ownerId`, each with `fieldsPerForm` fields `${prefix}${i}q${j}`. */
export async function seedForms(
  db: D1Database,
  ownerId: string,
  prefix: string,
  count: number,
  fieldsPerForm = 1
): Promise<void> {
  await db.exec(`WITH RECURSIVE f(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM f WHERE i < ${count})
    INSERT INTO forms(id, owner_id, slug, title, theme_json, settings_json, created_at, updated_at)
    SELECT '${prefix}' || i, '${ownerId}', '${prefix}-' || i, 'Form ' || i, '{}', '{}', 1, i FROM f;`);
  await db.exec(`WITH RECURSIVE f(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM f WHERE i < ${count}),
    q(j) AS (SELECT 1 UNION ALL SELECT j + 1 FROM q WHERE j < ${fieldsPerForm})
    INSERT INTO fields(id, form_id, position, type, label, description, placeholder, options_json, validation_json, logic_json, is_required, is_archived)
    SELECT '${prefix}' || f.i || 'q' || q.j, '${prefix}' || f.i, q.j, 'short_text', 'Question ' || q.j, '', '', '{}', '{}', '{}', 0, 0 FROM f, q;`);
}

/**
 * Seeds `perForm` responses `${prefix}${i}-s${k}` for each form `${prefix}${i}`.
 * Each response answers `${prefix}${i}q1`. `submittedAt` is a SQL expression over `s.k`.
 * Requires `perForm >= 1`.
 */
export async function seedSubmissions(
  db: D1Database,
  prefix: string,
  formCount: number,
  perForm: number,
  submittedAt = "1700000000000 + s.k"
): Promise<void> {
  await db.exec(`WITH RECURSIVE f(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM f WHERE i < ${formCount}),
    s(k) AS (SELECT 1 UNION ALL SELECT k + 1 FROM s WHERE k < ${perForm})
    INSERT INTO submissions(id, form_id, answers_json, submitted_at)
    SELECT '${prefix}' || f.i || '-s' || s.k, '${prefix}' || f.i,
      json_object('${prefix}' || f.i || 'q1', json_object('fieldId', '${prefix}' || f.i || 'q1',
        'label', 'Question 1', 'type', 'short_text', 'value', 'Answer ' || s.k)),
      ${submittedAt}
    FROM f, s;`);
}
