import { z } from "zod";
import { LogicRepository } from "./logic.repository";
import {
  ForbiddenException,
  NotFoundException,
} from "../../common/exceptions/http.exception";
import {
  mapFieldRow,
  parseSettingsJson,
} from "../forms/forms.service";
import { resolveVisibleFields } from "@/shared/schemas/logic-engine";
import type { AnswerValue } from "@/shared/schemas/submission.schema";
import type { FieldType } from "@/shared/schemas/form.schema";

/**
 * Request body for `POST /logic/evaluate`. Kept local to this module so the
 * shared submission schema stays untouched; answers accept any JSON value and
 * are interpreted defensively by the shared logic engine.
 */
export const evaluateLogicSchema = z.object({
  formId: z.string().min(1).max(64),
  answers: z.record(z.string(), z.unknown()).default({}),
});
export type EvaluateLogicInput = z.infer<typeof evaluateLogicSchema>;

export interface LogicFieldOption {
  id: string;
  label: string;
  type: FieldType;
}

export interface LogicEvaluationResult {
  visibleFieldIds: string[];
  requiredFieldIds: string[];
}

export class LogicService {
  constructor(private readonly repo: LogicRepository) {}

  /**
   * Lists the questions that can act as a logic source for a form. The caller
   * decides which option to exclude (typically the field being edited).
   */
  async listFieldOptions(
    ownerId: string,
    formId: string
  ): Promise<{ options: LogicFieldOption[] }> {
    await this.assertOwnedForm(ownerId, formId);
    const fieldRows = await this.repo.getActiveFields(formId);
    const options = fieldRows.map((row) => ({
      id: row.id,
      label: row.label,
      type: row.type as FieldType,
    }));
    return { options };
  }

  /**
   * Resolves which questions are currently visible and which are required for
   * a given answer snapshot, honouring conditional logic and hidden fields.
   */
  async evaluate(
    ownerId: string,
    input: EvaluateLogicInput
  ): Promise<LogicEvaluationResult> {
    const formRow = await this.assertOwnedForm(ownerId, input.formId);
    const settings = parseSettingsJson(formRow.settingsJson);
    const hiddenIds = new Set(settings.hiddenFieldIds);

    const activeFields = (await this.repo.getActiveFields(input.formId)).map(
      mapFieldRow
    );
    const answers = input.answers as Record<string, AnswerValue>;
    const visible = resolveVisibleFields(activeFields, answers);

    const visibleFieldIds: string[] = [];
    const requiredFieldIds: string[] = [];

    for (const field of visible) {
      if (hiddenIds.has(field.id)) continue;
      visibleFieldIds.push(field.id);
      if (field.effectiveRequired) {
        requiredFieldIds.push(field.id);
      }
    }

    return { visibleFieldIds, requiredFieldIds };
  }

  private async assertOwnedForm(ownerId: string, formId: string) {
    const row = await this.repo.findFormById(formId);
    if (!row) {
      throw new NotFoundException("Form not found.");
    }
    if (row.ownerId !== ownerId) {
      throw new ForbiddenException("You do not have access to this form.");
    }
    return row;
  }
}
