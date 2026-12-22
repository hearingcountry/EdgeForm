import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createTestD1Database, splitMigrationStatements } from "./d1-shim";
import type { D1Database } from "./d1-shim";

/**
 * Node-side harness for the EdgeForm Worker.
 *
 * `workerd` cannot start on this Windows machine, so integration tests import
 * the Worker entrypoint directly and drive `worker.fetch()` with a hand-built
 * `env` that provides the D1 shim plus the environment variables the Worker
 * reads. This exercises the real routing, guards, services and repositories.
 */

export interface TestHarness {
  fetch(
    path: string,
    init?: RequestInit & { cookie?: string }
  ): Promise<{ status: number; body: any; headers: Headers }>;
  db: D1Database;
  cookies: Map<string, string>;
  close(): void;
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function readMigrations(): Array<{ name: string; queries: string[] }> {
  const dir = path.join(ROOT, "drizzle");
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  return files.map((name) => ({
    name,
    queries: splitMigrationStatements(fs.readFileSync(path.join(dir, name), "utf8")),
  }));
}

export async function createHarness(
  label = "edgeform",
  envOverrides: Record<string, unknown> = {}
): Promise<TestHarness> {
  const db = createTestD1Database(readMigrations(), label);
  const cookies = new Map<string, string>();

  const env = {
    DB: db,
    ENVIRONMENT: "development",
    ADMIN_EMAILS: "admin@example.com",
    APP_BASE_URL: "http://localhost:5173",
    APP_SECRET: "integration-test-secret-value-at-least-32-chars",
    DEV_AUTH_BYPASS: "true",
    GOOGLE_CLIENT_ID: "",
    GOOGLE_CLIENT_SECRET: "",
    ...envOverrides,
  };

  // The Worker is imported lazily so each test file gets a fresh module graph.
  const workerModule = (await import("../../src/server/index")) as unknown as {
    default: {
      fetch(request: Request, env: unknown, ctx: unknown): Promise<Response>;
    };
  };
  const worker = workerModule.default;

  return {
    db,
    cookies,
    async fetch(path, init) {
      const headers = new Headers(init?.headers);
      if (init?.cookie) headers.set("Cookie", init.cookie);
      if (init?.body) headers.set("Content-Type", "application/json");

      const request = new Request(`http://localhost:5173${path}`, {
        method: init?.method,
        headers,
        body: init?.body as BodyInit | undefined,
      });

      const backgroundTasks: Promise<unknown>[] = [];
      const ctx = {
        waitUntil: (task: Promise<unknown>) => {
          backgroundTasks.push(task);
        },
        passThroughOnException: () => {},
        props: {},
      };

      const response = await worker.fetch(request, env as never, ctx as never);
      await Promise.all(backgroundTasks);

      const setCookie = response.headers.get("set-cookie");
      if (setCookie) {
        const [pair] = setCookie.split(";");
        const eq = pair?.indexOf("=") ?? -1;
        if (eq > 0) {
          cookies.set(pair!.slice(0, eq), pair!.slice(eq + 1));
        }
      }

      const text = await response.text();
      let body: any = text;
      try {
        body = JSON.parse(text);
      } catch {
        // keep raw text
      }

      return { status: response.status, body, headers: response.headers };
    },
    close() {
      // The shim keeps its own handle; the temp dir is left to the OS.
    },
  };
}

/**
 * Signs in through the local dev bypass and returns the session cookie so
 * subsequent admin requests are authenticated.
 */
export async function loginAsAdmin(
  harness: TestHarness,
  email = "admin@example.com"
): Promise<string> {
  const res = await harness.fetch("/api/auth/dev-login", {
    method: "POST",
    body: JSON.stringify({ email, name: "Admin Test", role: "admin" }),
  });
  if (res.status !== 200) {
    throw new Error(`dev-login failed with ${res.status}: ${JSON.stringify(res.body)}`);
  }
  const cookie = harness.cookies.get("edgeform_session");
  if (!cookie) throw new Error("dev-login did not set a session cookie");
  return `edgeform_session=${cookie}`;
}
