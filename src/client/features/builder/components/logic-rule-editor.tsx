import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import type {
  FieldLogic,
  FormField,
  LogicAction,
  LogicCondition,
  LogicOperator,
} from "@/shared/schemas/form.schema";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";
import { Separator } from "@/client/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";

interface LogicRuleEditorProps {
  /** The question whose visibility rule is being edited. */
  field: FormField;
  /** Every question in the form, used to populate the source dropdown. */
  fields: FormField[];
  onChange: (logic: FieldLogic) => void;
}

const ACTION_OPTIONS: Array<{ value: LogicAction; label: string; hint: string }> =
  [
    {
      value: "show",
      label: "Tampilkan",
      hint: "Pertanyaan ini hanya muncul bila semua kondisi terpenuhi.",
    },
    {
      value: "hide",
      label: "Sembunyikan",
      hint: "Pertanyaan ini disembunyikan bila semua kondisi terpenuhi.",
    },
    {
      value: "require",
      label: "Wajibkan",
      hint: "Pertanyaan ini menjadi wajib diisi bila semua kondisi terpenuhi.",
    },
  ];

const OPERATOR_OPTIONS: Array<{ value: LogicOperator; label: string }> = [
  { value: "equals", label: "sama dengan" },
  { value: "not_equals", label: "tidak sama dengan" },
  { value: "contains", label: "mengandung" },
  { value: "greater_than", label: "lebih besar dari" },
  { value: "less_than", label: "lebih kecil dari" },
  { value: "is_answered", label: "sudah dijawab" },
  { value: "is_not_answered", label: "belum dijawab" },
];

const OPERATORS_WITHOUT_VALUE: LogicOperator[] = [
  "is_answered",
  "is_not_answered",
];

function operatorNeedsValue(operator: LogicOperator): boolean {
  return !OPERATORS_WITHOUT_VALUE.includes(operator);
}

function truncate(text: string, max = 42): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function LogicRuleEditor({
  field,
  fields,
  onChange,
}: LogicRuleEditorProps) {
  const logic = field.logic;
  const conditions = logic.conditions;
  const sourceOptions = fields.filter((f) => f.id !== field.id);
  const hasConditions = conditions.length > 0;

  const updateCondition = (id: string, patch: Partial<LogicCondition>) => {
    onChange({
      ...logic,
      conditions: conditions.map((condition) =>
        condition.id === id ? { ...condition, ...patch } : condition
      ),
    });
  };

  const addCondition = () => {
    const firstSource = sourceOptions[0];
    if (!firstSource) return;
    onChange({
      ...logic,
      conditions: [
        ...conditions,
        {
          id: crypto.randomUUID(),
          sourceFieldId: firstSource.id,
          operator: "equals",
          value: "",
        },
      ],
    });
  };

  const removeCondition = (id: string) => {
    onChange({
      ...logic,
      conditions: conditions.filter((condition) => condition.id !== id),
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Aksi</Label>
        <Select
          value={logic.action}
          onValueChange={(val) =>
            val && onChange({ ...logic, action: val as LogicAction })
          }
        >
          <SelectTrigger size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ACTION_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {ACTION_OPTIONS.find((o) => o.value === logic.action)?.hint}
        </p>
      </div>

      <Separator />

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Kondisi</Label>
          <span className="text-[11px] text-muted-foreground">
            {hasConditions ? "Semua kondisi (AND)" : "Tanpa kondisi"}
          </span>
        </div>

        {sourceOptions.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-3 text-[11px] leading-relaxed text-muted-foreground">
            Tambahkan pertanyaan lain dulu agar bisa dipakai sebagai sumber
            kondisi.
          </p>
        ) : !hasConditions ? (
          <p className="rounded-lg border border-dashed border-border p-3 text-[11px] leading-relaxed text-muted-foreground">
            Belum ada kondisi. Pertanyaan ini akan mengikuti aksi default tanpa
            syarat.
          </p>
        ) : (
          <div className="space-y-3">
            {conditions.map((condition) => {
              const selectedSource = sourceOptions.find(
                (f) => f.id === condition.sourceFieldId
              );
              return (
                <div
                  key={condition.id}
                  className="space-y-2 rounded-lg border border-border bg-muted/30 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Jika jawaban dari
                    </span>
                    <button
                      type="button"
                      aria-label="Hapus kondisi"
                      onClick={() => removeCondition(condition.id)}
                      className="rounded p-1 text-muted-foreground hover:text-foreground"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} className="size-3.5" />
                    </button>
                  </div>

                  <Select
                    value={condition.sourceFieldId}
                    onValueChange={(val) =>
                      val && updateCondition(condition.id, { sourceFieldId: val })
                    }
                  >
                    <SelectTrigger size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {sourceOptions.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {truncate(option.label || "Pertanyaan tanpa judul")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={condition.operator}
                    onValueChange={(val) =>
                      val &&
                      updateCondition(condition.id, {
                        operator: val as LogicOperator,
                      })
                    }
                  >
                    <SelectTrigger size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {OPERATOR_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {operatorNeedsValue(condition.operator) && (
                    <Input
                      value={condition.value}
                      placeholder={
                        selectedSource?.type === "single_choice" ||
                        selectedSource?.type === "dropdown"
                          ? "Tulis salah satu opsi jawaban"
                          : "Tulis nilai pembanding"
                      }
                      onChange={(e) =>
                        updateCondition(condition.id, { value: e.target.value })
                      }
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {sourceOptions.length > 0 && conditions.length < 10 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            onClick={addCondition}
          >
            <HugeiconsIcon icon={Add01Icon} className="size-3.5" />
            <span>Tambah kondisi</span>
          </Button>
        )}
      </div>
    </div>
  );
}
