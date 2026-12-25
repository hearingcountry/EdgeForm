import { execFileSync, spawnSync } from "node:child_process";
import os from "node:os";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const ROOT = process.cwd();
const WRANGLER_CONFIG_PATH = path.join(ROOT, "wrangler.jsonc");
const DB_NAME = "edgeform-db";

function runPnpm(args: string[], opts?: { inherit?: boolean }): string {
  const cmd = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
  if (opts?.inherit) {
    const result = spawnSync(cmd, args, {
      cwd: ROOT,
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    if (result.status !== 0) {
      throw new Error(`Command failed: pnpm ${args.join(" ")}`);
    }
    return "";
  }

  return execFileSync(cmd, args, {
    cwd: ROOT,
    encoding: "utf-8",
    stdio: ["ignore", "pipe", "pipe"],
    shell: process.platform === "win32",
  });
}

function updateWranglerJsonc(updates: {
  databaseId?: string;
  adminEmails?: string;
}): void {
  let raw = fs.readFileSync(WRANGLER_CONFIG_PATH, "utf-8");

  if (updates.databaseId) {
    raw = raw.replace(
      /"database_id"\s*:\s*"[^"]*"/,
      `"database_id": "${updates.databaseId}"`
    );
  }

  if (updates.adminEmails !== undefined) {
    const escaped = updates.adminEmails.replace(/"/g, '\\"');
    raw = raw.replace(
      /"ADMIN_EMAILS"\s*:\s*"[^"]*"/,
      `"ADMIN_EMAILS": "${escaped}"`
    );
  }

  fs.writeFileSync(WRANGLER_CONFIG_PATH, raw, "utf-8");
}

function findOrCreateD1Database(): string {
  console.log(`\nChecking Cloudflare D1 database "${DB_NAME}"...`);
  try {
    const listOut = runPnpm(["exec", "wrangler", "d1", "list", "--json"]);
    const dbs = JSON.parse(listOut) as Array<{ name: string; uuid: string }>;
    const existing = dbs.find((db) => db.name === DB_NAME);
    if (existing?.uuid) {
      console.log(`Found existing D1 database: ${existing.uuid}`);
      return existing.uuid;
    }
  } catch {
    throw new Error("Could not list databases. Verify the Cloudflare account before retrying.")
  }

  console.log(`Creating D1 database "${DB_NAME}"...`);
  const createOut = runPnpm(["exec", "wrangler", "d1", "create", DB_NAME]);
  const uuidMatch = createOut.match(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
  );
  if (!uuidMatch) {
    throw new Error(
      `Could not extract database_id from Wrangler output:\n${createOut}`
    );
  }
  console.log(`Created D1 database: ${uuidMatch[0]}`);
  return uuidMatch[0];
}

async function main() {
  console.log("========================================");
  console.log("  EdgeForm One-Command Cloudflare Setup");
  console.log("========================================\n");

  console.log("1. Verifying Wrangler authentication...");
  try {
    runPnpm(["exec", "wrangler", "whoami"], { inherit: true });
  } catch {
    console.error(
      "\nNot logged in to Cloudflare. Please run `pnpm exec wrangler login` first, then re-run `pnpm run setup`."
    );
    process.exit(1);
  }

  const rl = readline.createInterface({ input, output });
  try {
    const adminEmails = (
      await rl.question(
        "\n2. Enter allowlisted Admin Google email(s) (comma-separated): "
      )
    ).trim();

    if (!adminEmails) {
      console.log(
        "Warning: ADMIN_EMAILS is empty. You can set it later in wrangler.jsonc."
      );
    }

    const googleClientId = (
      await rl.question(
        "3. Google OAuth Client ID (press Enter to configure later): "
      )
    ).trim();

    const googleClientSecret = googleClientId
      ? (await rl.question("4. Google OAuth Client Secret: ")).trim()
      : "";

    // Check remote state before making changes. Never rotate an existing salt on retry.
    const secrets: Record<string, string> = {};
    let existing: { name: string }[];
    try {
      existing = JSON.parse(runPnpm(["exec", "wrangler", "secret", "list", "--format", "json"]));
    } catch (error) {
      const stderr = String((error as { stderr?: string }).stderr);
      if (!/\b10007\b/.test(stderr)) throw new Error("Could not verify existing Worker secrets. Setup stopped.");
      existing = []; // Worker does not exist yet.
    }
    if (!existing.some(({ name }) => name === "APP_SECRET")) secrets.APP_SECRET = crypto.randomBytes(32).toString("hex");
    if (googleClientId && !googleClientSecret) throw new Error("Google client secret required.");
    if (googleClientId) {
      secrets.GOOGLE_CLIENT_ID = googleClientId;
      secrets.GOOGLE_CLIENT_SECRET = googleClientSecret;
    }

    const databaseId = findOrCreateD1Database();
    updateWranglerJsonc({ databaseId, adminEmails: adminEmails || undefined });
    console.log("Updated wrangler.jsonc with D1 database_id and ADMIN_EMAILS.");

    console.log("\n5. Applying Drizzle SQL migrations to remote D1...");
    runPnpm(["run", "db:migrate:remote"], { inherit: true });

    console.log("\n6. Generating Worker TypeScript bindings...");
    runPnpm(["run", "cf-typegen"], { inherit: true });

    console.log("\n7. Building and deploying EdgeForm Worker...");
    runPnpm(["run", "build"], { inherit: true });
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edgeform-setup-"));
    const file = path.join(dir, "bindings.json");
    try {
      const args = ["exec", "wrangler", "deploy"];
      if (Object.keys(secrets).length) {
        fs.writeFileSync(file, JSON.stringify(secrets), { mode: 0o600 });
        args.push("--secrets-file", process.platform === "win32" ? '"' + file + '"' : file);
      }
      runPnpm(args, { inherit: true });
    } finally {
      fs.rmSync(file, { force: true });
      fs.rmdirSync(dir);
    }

    console.log("\n========================================");
    console.log("  EdgeForm is live on Cloudflare Workers!");
    console.log("========================================");
    console.log(
      "\nNext step: Add your Worker callback URL to Google Cloud Console -> OAuth 2.0 Authorized Redirect URIs:"
    );
    console.log("  https://<your-worker-domain>/api/auth/google/callback\n");
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error("\nSetup failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
