import type { AbuseReportRow } from "../../database";
import type { User } from "@/shared/schemas/auth.schema";
import { hashIpAddress } from "../../common/utils/crypto.util";
import {
  ForbiddenException,
  NotFoundException,
} from "../../common/exceptions/http.exception";
import type {
  AbuseReportReason,
  AbuseReportStatus,
} from "@/shared/schemas/report.schema";
import { ReportsRepository } from "./reports.repository";

export const REPORT_LIMIT_PER_HOUR = 5;
const REPORT_WINDOW_MS = 60 * 60 * 1000;

export class ReportsService {
  constructor(private readonly repo: ReportsRepository) {}

  /**
   * Stores a report unless the slug is unknown or the IP has reached the hourly
   * limit for this form. The caller returns 202 either way, so this never reveals which.
   */
  async submitReport(input: {
    slug: string;
    reason: AbuseReportReason;
    details?: string;
    clientIp: string;
    appSecret: string;
  }): Promise<void> {
    const form = await this.repo.findFormBySlug(input.slug);
    if (!form) return;

    const ipHash = await hashIpAddress(input.clientIp, input.appSecret);
    const recent = await this.repo.countRecentByIp(
      form.id,
      ipHash,
      Date.now() - REPORT_WINDOW_MS
    );
    if (recent >= REPORT_LIMIT_PER_HOUR) return;

    await this.repo.insert({
      id: crypto.randomUUID(),
      formId: form.id,
      reporterIpHash: ipHash,
      reason: input.reason,
      details: input.details ?? "",
      createdAt: Date.now(),
    });
  }

  async listReports(user: Pick<User, "id" | "role">, formId: string): Promise<AbuseReportRow[]> {
    await this.assertCanManage(user, formId);
    return this.repo.listByForm(formId);
  }

  async updateReport(
    user: Pick<User, "id" | "role">,
    formId: string,
    reportId: string,
    status: AbuseReportStatus
  ): Promise<AbuseReportRow> {
    await this.assertCanManage(user, formId);
    const report = await this.repo.updateStatus(
      formId,
      reportId,
      status,
      status === "open" ? null : Date.now()
    );
    if (!report) throw new NotFoundException("Report not found.");
    return report;
  }

  private async assertCanManage(user: Pick<User, "id" | "role">, formId: string): Promise<void> {
    const form = await this.repo.findFormById(formId);
    if (!form) throw new NotFoundException("Form not found.");
    if (form.ownerId !== user.id && user.role !== "admin") {
      throw new ForbiddenException("You do not have access to this form.");
    }
  }
}
