import { execFileSync, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const ROOT = process.cwd();
const WRANGLER_CONFIG_PATH = path.join(ROOT, "wrangler.jsonc");
const DB_NAME = "edgeform-db";

function runPnpm(args: string[], opts?: { inherit?: boolean; stdinText?: string }): string {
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

  if (opts?.stdinText !== undefined) {
    const result = spawnSync(cmd, args, {
      cwd: ROOT,
      input: opts.stdinText,
      encoding: "utf-8",
      shell: process.platform === "win32",
    });
    if (result.status !== 0) {
      throw new Error(
        `Command failed: pnpm ${args.join(" ")}\n${result.stderr || result.stdout}`
      );
    }
    return result.stdout ?? "";
  }

  return execFileSync(cmd, args, {
    cwd: ROOT,
    encoding: "utf-8",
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
    // Proceed to create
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

    const databaseId = findOrCreateD1Database();
    updateWranglerJsonc({ databaseId, adminEmails });
    console.log("Updated wrangler.jsonc with D1 database_id and ADMIN_EMAILS.");

    console.log("\n5. Applying Drizzle SQL migrations to remote D1...");
    runPnpm(["run", "db:migrate:remote"], { inherit: true });

    console.log("\n6. Generating Worker TypeScript bindings...");
    runPnpm(["run", "cf-typegen"], { inherit: true });

    console.log("\n7. Building and deploying EdgeForm Worker...");
    runPnpm(["run", "deploy"], { inherit: true });

    console.log("\n8. Configuring Worker secrets...");
    const appSecret = crypto.randomBytes(32).toString("hex");
    runPnpm(["exec", "wrangler", "secret", "put", "APP_SECRET"], {
      stdinText: `${appSecret}\n`,
    });
    console.log("Set APP_SECRET.");

    if (googleClientId && googleClientSecret) {
      runPnpm(["exec", "wrangler", "secret", "put", "GOOGLE_CLIENT_ID"], {
        stdinText: `${googleClientId}\n`,
      });
      runPnpm(["exec", "wrangler", "secret", "put", "GOOGLE_CLIENT_SECRET"], {
        stdinText: `${googleClientSecret}\n`,
      });
      console.log("Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.");
    } else {
      console.log(
        "\nSkipped Google OAuth secrets. Set them anytime with:\n" +
          "  pnpm exec wrangler secret put GOOGLE_CLIENT_ID\n" +
          "  pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET"
      );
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
