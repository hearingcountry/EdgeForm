import type { AnswerValue } from "@/shared/schemas/submission.schema";

/**
 * Lightweight in-process event bus used to decouple the player/forms modules
 * from the automation module. A module registers a handler for a channel and
 * the emitting module dispatches without importing it.
 *
 * Handlers must never throw: failures are swallowed and logged so a broken
 * webhook cannot break a form submission.
 */

export interface SubmissionCreatedEvent {
  formId: string;
  submissionId: string;
  submittedAt: number;
  respondentEmail: string | null;
  respondentName: string | null;
  answers: Record<string, AnswerValue>;
  /** Raw form row fields the automation layer needs (already JSON columns). */
  form: {
    id: string;
    slug: string;
    title: string;
    webhookJson: string;
    emailJson: string;
    aiJson: string;
  };
}

/**
 * Request-scoped context attached to a dispatch. It carries the bindings the
 * automation handlers need so they never have to import the
 * `cloudflare:workers` module, which only exists inside the Workers runtime.
 */
export interface AutomationDispatchContext {
  db: unknown;
  resendApiKey?: string;
}

export type SubmissionCreatedHandler = (
  event: SubmissionCreatedEvent,
  context: AutomationDispatchContext
) => Promise<void>;

export type AutomationChannel = "webhook" | "email";

const handlers = new Map<string, Set<SubmissionCreatedHandler>>();

export function onSubmissionCreated(
  channel: AutomationChannel,
  handler: SubmissionCreatedHandler
): () => void {
  const key = `submission.created:${channel}`;
  const set = handlers.get(key) ?? new Set<SubmissionCreatedHandler>();
  set.add(handler);
  handlers.set(key, set);
  return () => {
    set.delete(handler);
  };
}

/**
 * Dispatches the event to every registered handler for the given channel.
 * A failing handler is logged and never propagated to the caller.
 */
export async function dispatchSubmissionCreated(
  channel: AutomationChannel,
  event: SubmissionCreatedEvent,
  context: AutomationDispatchContext
): Promise<void> {
  const set = handlers.get(`submission.created:${channel}`);
  if (!set || set.size === 0) return;

  await Promise.all(
    Array.from(set).map(async (handler) => {
      try {
        await handler(event, context);
      } catch (error) {
        console.error(
          `[automation:${channel}] handler failed`,
          error instanceof Error ? error.message : String(error)
        );
      }
    })
  );
}
