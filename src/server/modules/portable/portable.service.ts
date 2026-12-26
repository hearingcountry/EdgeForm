import type { FormsService } from "../forms/forms.service";
import { exportFormDetail, prepareImport } from "./portable.format";

export class PortableService {
  constructor(private readonly forms: FormsService) {}

  async exportForm(ownerId: string, formId: string) {
    const detail = await this.forms.getOwnerFormDetail(ownerId, formId);
    return exportFormDetail(detail);
  }

  /** Always creates a draft owned by the caller; the report is returned with or without an import. */
  async importDocument(ownerId: string, raw: unknown, dryRun: boolean) {
    const { report, form: prepared } = prepareImport(raw);
    if (!prepared || dryRun) return { report, form: null };

    const draft = await this.forms.createForm(ownerId, { title: prepared.title, description: "", template: "blank" });
    try {
      const form = await this.forms.updateForm(ownerId, draft.id, {
        description: prepared.description,
        layoutMode: prepared.layoutMode,
        requireGoogleLogin: prepared.requireGoogleLogin,
        theme: prepared.theme,
        settings: prepared.settings,
        fields: prepared.fields,
      });
      return { report, form };
    } catch (error) {
      await this.forms.deleteForm(ownerId, draft.id);
      throw error;
    }
  }
}
