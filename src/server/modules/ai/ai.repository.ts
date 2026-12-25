import { and, count, desc, eq, inArray, max } from "drizzle-orm";
import type { Database, FormRow, SubmissionRow } from "../../database";
import { forms, submissions } from "../../database";

/**
 * Persistence for the AI module. The only mutable state lives on the `forms`
 * row (`ai_json` config, `ai_summary` cache) so no new tables are needed.
 */
export class AiRepository {
  constructor(private readonly db: Database) {}

  async findFormById(formId: string): Promise<FormRow | null> {
    const rows = await this.db
      .select()
      .from(forms)
      .where(eq(forms.id, formId))
      .limit(1);
    return rows[0] ?? null;
  }

  /** Most recent submissions for a form, capped to keep prompts small. */
  async listRecentSubmissions(
    formId: string,
    limit: number
  ): Promise<SubmissionRow[]> {
    return this.db
      .select()
      .from(submissions)
      .where(eq(submissions.formId, formId))
      .orderBy(desc(submissions.submittedAt))
      .limit(limit);
  }

  /** Submissions explicitly selected by id, scoped to the owning form. */
  async listSubmissionsByIds(
    formId: string,
    ids: string[]
  ): Promise<SubmissionRow[]> {
    if (ids.length === 0) return [];
    return this.db
      .select()
      .from(submissions)
      .where(
        and(eq(submissions.formId, formId), inArray(submissions.id, ids))
      )
      .orderBy(desc(submissions.submittedAt));
  }

  /** Response count and newest submission time, read in one aggregate query. */
  async getSubmissionStats(
    formId: string
  ): Promise<{ responseCount: number; latestSubmittedAt: number | null }> {
    const rows = await this.db
      .select({ total: count(), latest: max(submissions.submittedAt) })
      .from(submissions)
      .where(eq(submissions.formId, formId));
    return {
      responseCount: rows[0]?.total ?? 0,
      latestSubmittedAt: rows[0]?.latest ?? null,
    };
  }

  async saveConfig(formId: string, aiJson: string): Promise<void> {
    await this.db
      .update(forms)
      .set({ aiJson, updatedAt: Date.now() })
      .where(eq(forms.id, formId));
  }

  async saveSummary(
    formId: string,
    summary: string,
    generatedAt: number
  ): Promise<void> {
    await this.db
      .update(forms)
      .set({
        aiSummary: summary,
        aiSummaryGeneratedAt: generatedAt,
        updatedAt: Date.now(),
      })
      .where(eq(forms.id, formId));
  }
}
