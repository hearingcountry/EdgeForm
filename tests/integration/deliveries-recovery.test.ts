import { afterEach, expect, it } from "vitest";
import { createHarness, loginAsAdmin, type TestHarness } from "./harness";

/**
 * Delivery recovery: stale `pending` rows are re-run by reconciliation, owner
 * retries reuse the delivery id as Idempotency-Key, and delivered rows are never
 * sent again. Provider HTTP is mocked; no real webhook or Resend call is made.
 */

const WEBHOOK_URL = "https://receiver.test/hook";
const FIELD_ID = "delivery-answer";

type Sent = { url: string; headers: Record<string, string>; body: string };

function mockFetch(
  respond: (sent: Sent, index: number) => Response | Error | Promise<Response | Error>
) {
  const sent: Sent[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const entry: Sent = {
      url: String(url),
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: String(init?.body ?? ""),
    };
    sent.push(entry);
    const result = await respond(entry, sent.length - 1);
    if (result instanceof Error) throw result;
    return result;
  };
  return {
    sent,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

async function createPublishedForm(
  harness: TestHarness,
  cookie: string,
  automation: { webhook?: unknown; email?: unknown }
) {
  const created = await harness.fetch("/api/forms", {
    method: "POST",
    cookie,
    body: JSON.stringify({ title: "Delivery Recovery" }),
  });
  expect(created.status).toBe(201);
  const { id, slug } = created.body.form;
  const fields = await harness.fetch(`/api/forms/${id}/fields`, {
    method: "PUT",
    cookie,
    body: JSON.stringify({
      fields: [{ id: FIELD_ID, type: "short_text", label: "Name", isRequired: true }],
    }),
  });
  expect(fields.status).toBe(200);
  const published = await harness.fetch(`/api/forms/${id}`, {
    method: "PATCH",
    cookie,
    body: JSON.stringify({ status: "published" }),
  });
  expect(published.status).toBe(200);
  if (automation.webhook) {
    const res = await harness.fetch(`/api/automation/${id}/webhook`, {
      method: "PUT",
      cookie,
      body: JSON.stringify(automation.webhook),
    });
    expect(res.status).toBe(200);
  }
  if (automation.email) {
    const res = await harness.fetch(`/api/automation/${id}/email`, {
      method: "PUT",
      cookie,
      body: JSON.stringify(automation.email),
    });
    expect(res.status).toBe(200);
  }
  return { id, slug };
}

async function submit(harness: TestHarness, slug: string, value: string) {
  const res = await harness.fetch(`/api/f/${slug}/submit`, {
    method: "POST",
    body: JSON.stringify({ answers: { [FIELD_ID]: value } }),
  });
  expect(res.status).toBe(201);
  return res.body.submissionId as string;
}

/** Inserts a row the way a Worker stopped mid-send would leave it. */
async function insertPendingRow(
  harness: TestHarness,
  row: { id: string; formId: string; submissionId: string; createdAt: number; attempts: number }
) {
  await harness.db
    .prepare(
      `INSERT INTO automation_deliveries
        (id, form_id, submission_id, channel, event, target, status, attempts, created_at)
       VALUES (?, ?, ?, 'webhook', 'submission.created', ?, 'pending', ?, ?)`
    )
    .bind(row.id, row.formId, row.submissionId, WEBHOOK_URL, row.attempts, row.createdAt)
    .run();
}

async function listDeliveries(harness: TestHarness, cookie: string, formId: string) {
  const res = await harness.fetch(`/api/automation/${formId}/deliveries`, { cookie });
  expect(res.status).toBe(200);
  return res.body.deliveries as Array<{
    id: string;
    status: string;
    attempts: number;
    error: string | null;
    deliveredAt: number | null;
  }>;
}

const TEN_MINUTES = 10 * 60_000;
let mock: ReturnType<typeof mockFetch> | undefined;

afterEach(() => {
  mock?.restore();
  mock = undefined;
});

it("re-runs a stale pending webhook on reconcile and records the final attempt count", async () => {
  const harness = await createHarness("deliveries-reconcile");
  const cookie = await loginAsAdmin(harness);
  const { id: formId, slug } = await createPublishedForm(harness, cookie, {
    webhook: { enabled: false, url: WEBHOOK_URL },
  });
  const submissionId = await submit(harness, slug, "Stopped Worker");
  await harness.fetch(`/api/automation/${formId}/webhook`, {
    method: "PUT",
    cookie,
    body: JSON.stringify({ enabled: true, url: WEBHOOK_URL }),
  });

  // A Worker stopped after one attempt: the row is pending and older than the threshold.
  const staleId = "stale-delivery";
  await insertPendingRow(harness, {
    id: staleId,
    formId,
    submissionId,
    createdAt: Date.now() - TEN_MINUTES,
    attempts: 1,
  });
  // A fresh pending row may still be in flight and must not be re-sent yet.
  await insertPendingRow(harness, {
    id: "fresh-delivery",
    formId,
    submissionId,
    createdAt: Date.now(),
    attempts: 0,
  });

  mock = mockFetch(() => new Response(null, { status: 204 }));
  const deliveries = await listDeliveries(harness, cookie, formId);

  expect(mock.sent).toHaveLength(1);
  expect(mock.sent[0]!.url).toBe(WEBHOOK_URL);
  expect(mock.sent[0]!.headers["idempotency-key"]).toBe(staleId);
  const stale = deliveries.find((row) => row.id === staleId)!;
  expect(stale.status).toBe("delivered");
  expect(stale.attempts).toBe(2);
  expect(stale.deliveredAt).not.toBeNull();
  const fresh = deliveries.find((row) => row.id === "fresh-delivery")!;
  expect(fresh.status).toBe("pending");
  expect(fresh.attempts).toBe(0);
});

it("sends a stale pending delivery once when two owner list calls race", async () => {
  const harness = await createHarness("deliveries-reconcile-race");
  const cookie = await loginAsAdmin(harness);
  const { id: formId, slug } = await createPublishedForm(harness, cookie, {
    webhook: { enabled: false, url: WEBHOOK_URL },
  });
  const submissionId = await submit(harness, slug, "Race");
  await harness.fetch(`/api/automation/${formId}/webhook`, {
    method: "PUT",
    cookie,
    body: JSON.stringify({ enabled: true, url: WEBHOOK_URL }),
  });
  const raceId = "race-delivery";
  await insertPendingRow(harness, {
    id: raceId,
    formId,
    submissionId,
    createdAt: Date.now() - TEN_MINUTES,
    attempts: 1,
  });

  // A slow receiver keeps the first send in flight while the second list call reads the row.
  mock = mockFetch(async () => {
    await new Promise((resolve) => setTimeout(resolve, 100));
    return new Response(null, { status: 204 });
  });
  await Promise.all([
    listDeliveries(harness, cookie, formId),
    listDeliveries(harness, cookie, formId),
  ]);

  expect(mock.sent).toHaveLength(1);
  expect(mock.sent[0]!.headers["idempotency-key"]).toBe(raceId);
  const [row] = (await listDeliveries(harness, cookie, formId)).filter((item) => item.id === raceId);
  expect(row!.status).toBe("delivered");
  expect(row!.attempts).toBe(2);
});

it("ends a reconciled delivery as failed with attempts counted when the receiver keeps failing", async () => {
  const harness = await createHarness("deliveries-reconcile-fail");
  const cookie = await loginAsAdmin(harness);
  const { id: formId, slug } = await createPublishedForm(harness, cookie, {
    webhook: { enabled: false, url: WEBHOOK_URL },
  });
  const submissionId = await submit(harness, slug, "Timeout");
  await harness.fetch(`/api/automation/${formId}/webhook`, {
    method: "PUT",
    cookie,
    body: JSON.stringify({ enabled: true, url: WEBHOOK_URL }),
  });
  // The first send timed out and the Worker stopped before it wrote the outcome.
  await insertPendingRow(harness, {
    id: "timed-out-delivery",
    formId,
    submissionId,
    createdAt: Date.now() - TEN_MINUTES,
    attempts: 1,
  });

  mock = mockFetch(() => new Error("The operation was aborted due to timeout"));
  const deliveries = await listDeliveries(harness, cookie, formId);

  const row = deliveries.find((item) => item.id === "timed-out-delivery")!;
  expect(row.status).toBe("failed");
  expect(row.error).toContain("timeout");
  // One earlier attempt plus the three attempts of this run.
  expect(row.attempts).toBe(4);
  expect(row.deliveredAt).toBeNull();
});

it("lets the owner retry a failed webhook with the same Idempotency-Key and blocks resending a delivered one", async () => {
  const harness = await createHarness("deliveries-retry");
  const cookie = await loginAsAdmin(harness);
  const { id: formId, slug } = await createPublishedForm(harness, cookie, {
    webhook: { enabled: true, url: WEBHOOK_URL },
  });

  // The receiver fails the first run (three attempts), then recovers.
  mock = mockFetch((_sent, index) =>
    index < 3 ? new Response("unavailable", { status: 503 }) : new Response(null, { status: 204 })
  );
  await submit(harness, slug, "Retry me");
  const [failed] = await listDeliveries(harness, cookie, formId);
  expect(failed!.status).toBe("failed");
  expect(failed!.attempts).toBe(3);
  expect(mock.sent).toHaveLength(3);
  const deliveryKey = mock.sent[0]!.headers["idempotency-key"];
  expect(deliveryKey).toBe(failed!.id);

  const retried = await harness.fetch(
    `/api/automation/${formId}/deliveries/${failed!.id}/retry`,
    { method: "POST", cookie }
  );
  expect(retried.status).toBe(200);
  expect(retried.body.delivery.status).toBe("delivered");
  expect(retried.body.delivery.attempts).toBe(4);
  expect(mock.sent).toHaveLength(4);
  expect(mock.sent[3]!.headers["idempotency-key"]).toBe(deliveryKey);

  const again = await harness.fetch(
    `/api/automation/${formId}/deliveries/${failed!.id}/retry`,
    { method: "POST", cookie }
  );
  expect(again.status).toBe(409);
  expect(mock.sent).toHaveLength(4);
});

it("refuses a retry from another admin and for an unknown delivery", async () => {
  const harness = await createHarness("deliveries-retry-owner", {
    ADMIN_EMAILS: "admin@example.com,other@example.com",
  });
  const cookie = await loginAsAdmin(harness);
  const otherCookie = await loginAsAdmin(harness, "other@example.com");
  const { id: formId, slug } = await createPublishedForm(harness, cookie, {
    webhook: { enabled: true, url: WEBHOOK_URL },
  });
  mock = mockFetch(() => new Response("unavailable", { status: 503 }));
  await submit(harness, slug, "Owned");
  const [row] = await listDeliveries(harness, cookie, formId);
  const sentBefore = mock.sent.length;

  const foreign = await harness.fetch(
    `/api/automation/${formId}/deliveries/${row!.id}/retry`,
    { method: "POST", cookie: otherCookie }
  );
  expect(foreign.status).toBe(403);
  const missing = await harness.fetch(
    `/api/automation/${formId}/deliveries/no-such-delivery/retry`,
    { method: "POST", cookie }
  );
  expect(missing.status).toBe(404);
  expect(mock.sent.length).toBe(sentBefore);
});

it("retries a failed email with the same Idempotency-Key and never resends a delivered one", async () => {
  const harness = await createHarness("deliveries-email", { RESEND_API_KEY: "re_test_key" });
  const cookie = await loginAsAdmin(harness);
  const { id: formId, slug } = await createPublishedForm(harness, cookie, {
    email: {
      enabled: true,
      recipientEmail: "owner@example.com",
      provider: "resend",
      includeAnswers: true,
    },
  });

  mock = mockFetch((_sent, index) =>
    index === 0 ? new Response("server error", { status: 500 }) : new Response("{}", { status: 200 })
  );
  await submit(harness, slug, "Email");
  const [failed] = await listDeliveries(harness, cookie, formId);
  expect(failed!.status).toBe("failed");
  expect(failed!.attempts).toBe(1);
  expect(mock.sent[0]!.url).toBe("https://api.resend.com/emails");
  expect(mock.sent[0]!.headers["idempotency-key"]).toBe(failed!.id);

  const retried = await harness.fetch(
    `/api/automation/${formId}/deliveries/${failed!.id}/retry`,
    { method: "POST", cookie }
  );
  expect(retried.status).toBe(200);
  expect(retried.body.delivery.status).toBe("delivered");
  expect(retried.body.delivery.attempts).toBe(2);
  expect(mock.sent).toHaveLength(2);
  expect(mock.sent[1]!.headers["idempotency-key"]).toBe(failed!.id);

  const again = await harness.fetch(
    `/api/automation/${formId}/deliveries/${failed!.id}/retry`,
    { method: "POST", cookie }
  );
  expect(again.status).toBe(409);
  // Listing a delivered email does not reconcile it either.
  await listDeliveries(harness, cookie, formId);
  expect(mock.sent).toHaveLength(2);
});
