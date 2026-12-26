import { PilotRepository } from "./pilot.repository";

/** Shapes aggregate rows into the operator usage view. Holds no answer content, emails or hashes. */
export class PilotService {
  constructor(private readonly repo: PilotRepository) {}

  async getUsage() {
    const [forms, responses, uploads, deliveryRows] = await Promise.all([
      this.repo.formTotals(),
      this.repo.responseTotal(),
      this.repo.uploadTotals(),
      this.repo.deliveryCounts(),
    ]);

    const deliveries = { pending: 0, delivered: 0, failed: 0 };
    for (const row of deliveryRows) {
      if (row.status in deliveries) deliveries[row.status as keyof typeof deliveries] = row.count;
    }

    return {
      forms: { total: forms.total, owners: forms.owners },
      responses: { total: responses },
      uploads: {
        count: uploads.count,
        bytes: uploads.bytes,
        linked: { count: uploads.linkedCount, bytes: uploads.linkedBytes },
        unclaimed: { count: uploads.unclaimedCount, oldestCreatedAt: uploads.oldestUnclaimedAt },
      },
      pendingUploadDeletions: { count: uploads.pendingDeletions },
      deliveries,
      generatedAt: Date.now(),
    };
  }
}
