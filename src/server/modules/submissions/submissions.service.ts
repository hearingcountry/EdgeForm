import type { SubmissionRow } from "../../database";
import { FormsRepository } from "../forms/forms.repository";
import { FormsService, mapFieldRow } from "../forms/forms.service";
import { SubmissionsRepository } from "./submissions.repository";
import { NotFoundException } from "../../common/exceptions/http.exception";
import { buildCsvDocument } from "../../common/utils/csv.util";
import type {
  DailySubmissionPoint,
  FieldAnalyticsItem,
  StoredAnswerEntry,
  SubmissionRecord,
} from "@/shared/schemas/submission.schema";

function parseAnswersJson(raw: string): Record<string, StoredAnswerEntry> {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return parsed as Record<string, StoredAnswerEntry>;
    }
    return {};
  } catch {
    return {};
  }
}

function mapSubmissionRow(row: SubmissionRow): SubmissionRecord {
  return {
    id: row.id,
    formId: row.formId,
    respondentEmail: row.respondentEmail,
    respondentName: row.respondentName,
    answers: parseAnswersJson(row.answersJson),
    submittedAt: row.submittedAt,
  };
}

export class SubmissionsService {
  constructor(
    private readonly formsRepo: FormsRepository,
    private readonly formsService: FormsService,
    private readonly submissionsRepo: SubmissionsRepository
  ) {}

  async listFormSubmissions(
    ownerId: string,
    formId: string,
    options: { page: number; limit: number }
  ): Promise<{
    submissions: SubmissionRecord[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    await this.formsService.assertOwnedForm(ownerId, formId);
    const limit = Math.min(Math.max(options.limit, 1), 100);
    const page = Math.max(options.page, 1);
    const offset = (page - 1) * limit;

    const { rows, total } = await this.submissionsRepo.listPaginated(formId, {
      limit,
      offset,
    });

    return {
      submissions: rows.map(mapSubmissionRow),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async getFormAnalytics(
    ownerId: string,
    formId: string
  ): Promise<{
    totalSubmissions: number;
    latestSubmittedAt: number | null;
    dailyTimeline: DailySubmissionPoint[];
    fields: FieldAnalyticsItem[];
  }> {
    await this.formsService.assertOwnedForm(ownerId, formId);
    const [activeFieldRows, submissionRows] = await Promise.all([
      this.formsRepo.getActiveFields(formId),
      this.submissionsRepo.listAllByForm(formId),
    ]);

    const parsedFields = activeFieldRows.map(mapFieldRow);
    const parsedSubmissions = submissionRows.map(mapSubmissionRow);
    const totalSubmissions = parsedSubmissions.length;

    // Build 14-day UTC daily timeline
    const todayUtc = new Date();
    todayUtc.setUTCHours(0, 0, 0, 0);
    const dayMap = new Map<string, number>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(todayUtc.getTime() - i * 86_400_000);
      dayMap.set(d.toISOString().slice(0, 10), 0);
    }
    for (const sub of parsedSubmissions) {
      const key = new Date(sub.submittedAt).toISOString().slice(0, 10);
      if (dayMap.has(key)) {
        dayMap.set(key, (dayMap.get(key) ?? 0) + 1);
      }
    }
    const dailyTimeline: DailySubmissionPoint[] = Array.from(
      dayMap.entries()
    ).map(([date, count]) => ({ date, count }));

    const analytics: FieldAnalyticsItem[] = parsedFields.map((field) => {
      const counts = new Map<string, number>();
      let totalAnswered = 0;
      let ratingSum = 0;

      if (
        field.type === "single_choice" ||
        field.type === "multiple_choice" ||
        field.type === "dropdown"
      ) {
        for (const choice of field.options.choices ?? []) {
          counts.set(choice.label, 0);
        }
      } else if (field.type === "rating") {
        const min = field.options.rating?.min ?? 1;
        const max = field.options.rating?.max ?? 5;
        for (let score = min; score <= max; score++) {
          counts.set(String(score), 0);
        }
      }

      for (const sub of parsedSubmissions) {
        const entry = sub.answers[field.id];
        const value = entry?.value;
        if (
          value === null ||
          value === undefined ||
          value === "" ||
          (Array.isArray(value) && value.length === 0)
        ) {
          continue;
        }
        totalAnswered += 1;

        if (field.type === "multiple_choice" && Array.isArray(value)) {
          for (const item of value) {
            counts.set(item, (counts.get(item) ?? 0) + 1);
          }
        } else if (field.type === "rating") {
          const numeric = Number(value);
          if (!Number.isNaN(numeric)) {
            ratingSum += numeric;
            const key = String(numeric);
            counts.set(key, (counts.get(key) ?? 0) + 1);
          }
        } else if (
          field.type === "single_choice" ||
          field.type === "dropdown"
        ) {
          const key = String(value);
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      }

      const denominator = totalAnswered > 0 ? totalAnswered : 1;
      const distribution = Array.from(counts.entries()).map(([label, count]) => ({
        label,
        count,
        percentage:
          totalAnswered > 0 ? Math.round((count / denominator) * 1000) / 10 : 0,
      }));

      return {
        fieldId: field.id,
        label: field.label,
        type: field.type,
        totalAnswered,
        ...(field.type === "rating" && totalAnswered > 0
          ? { averageRating: Math.round((ratingSum / totalAnswered) * 100) / 100 }
          : {}),
        distribution,
      };
    });

    return {
      totalSubmissions,
      latestSubmittedAt: parsedSubmissions[0]?.submittedAt ?? null,
      dailyTimeline,
      fields: analytics,
    };
  }

  async exportAsCsv(
    ownerId: string,
    formId: string
  ): Promise<{ filename: string; content: string }> {
    const formRow = await this.formsService.assertOwnedForm(ownerId, formId);
    const [allFieldRows, submissionRows] = await Promise.all([
      this.formsRepo.getAllFields(formId),
      this.submissionsRepo.listAllByForm(formId),
    ]);

    const parsedSubmissions = submissionRows.map(mapSubmissionRow);

    // Build ordered column definitions: active fields first, plus any archived fields present in submissions
    const activeFields = allFieldRows.filter((f) => f.isArchived === 0);
    const archivedFields = allFieldRows.filter((f) => f.isArchived === 1);
    const answeredIds = new Set<string>();
    for (const sub of parsedSubmissions) {
      for (const key of Object.keys(sub.answers)) {
        answeredIds.add(key);
      }
    }

    const columns = [
      ...activeFields.map((f) => ({ id: f.id, label: f.label })),
      ...archivedFields
        .filter((f) => answeredIds.has(f.id))
        .map((f) => ({ id: f.id, label: `${f.label} (Archived)` })),
    ];

    const headers = [
      "Submission ID",
      "Submitted At (UTC)",
      "Respondent Name",
      "Respondent Email",
      ...columns.map((col) => col.label),
    ];

    const rows = parsedSubmissions.map((sub) => [
      sub.id,
      new Date(sub.submittedAt).toISOString(),
      sub.respondentName ?? "",
      sub.respondentEmail ?? "",
      ...columns.map((col) => {
        const val = sub.answers[col.id]?.value;
        if (val === null || val === undefined) return "";
        return Array.isArray(val) ? val.join("; ") : val;
      }),
    ]);

    return {
      filename: `${formRow.slug}-responses.csv`,
      content: buildCsvDocument(headers, rows),
    };
  }

  async exportAsJson(
    ownerId: string,
    formId: string
  ): Promise<{
    filename: string;
    payload: {
      form: { id: string; slug: string; title: string };
      exportedAt: string;
      totalSubmissions: number;
      submissions: SubmissionRecord[];
    };
  }> {
    const formRow = await this.formsService.assertOwnedForm(ownerId, formId);
    const submissionRows = await this.submissionsRepo.listAllByForm(formId);
    const records = submissionRows.map(mapSubmissionRow);

    return {
      filename: `${formRow.slug}-responses.json`,
      payload: {
        form: {
          id: formRow.id,
          slug: formRow.slug,
          title: formRow.title,
        },
        exportedAt: new Date().toISOString(),
        totalSubmissions: records.length,
        submissions: records,
      },
    };
  }

  async deleteSubmission(
    ownerId: string,
    formId: string,
    submissionId: string
  ): Promise<void> {
    await this.formsService.assertOwnedForm(ownerId, formId);
    const deleted = await this.submissionsRepo.deleteById(formId, submissionId);
    if (!deleted) {
      throw new NotFoundException("Submission not found.");
    }
  }
}
