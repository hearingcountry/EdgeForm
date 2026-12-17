const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Escapes a value for RFC-4180 CSV and neutralizes Excel/Sheets formula injection.
 */
export function escapeCsvCell(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  let str = Array.isArray(raw) ? raw.join("; ") : String(raw);
  if (FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvDocument(
  headers: string[],
  rows: Array<Array<unknown>>
): string {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}\r\n`;
}
