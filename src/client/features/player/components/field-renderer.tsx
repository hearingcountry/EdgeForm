import * as React from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import type { AnswerValue, FormField } from "@/shared/types";
import { cn } from "@/client/lib/utils";
import { readFileAsBase64, uploadsApi } from "@/client/lib/api-uploads";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";

interface FieldRendererProps {
  formId: string;
  isPreview: boolean;
  field: FormField;
  value: AnswerValue | undefined;
  error?: string;
  autoFocus?: boolean;
  onChange: (value: AnswerValue) => void;
  onSubmitShortcut?: () => void;
}

const CHOICE_KEYS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function FieldRenderer({
  formId,
  isPreview,
  field,
  value,
  error,
  autoFocus = false,
  onChange,
  onSubmitShortcut,
}: FieldRendererProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  React.useEffect(() => {
    if (!autoFocus) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
      textareaRef.current?.focus({ preventScroll: true });
    }, 40);
    return () => window.clearTimeout(timer);
  }, [autoFocus, field.id]);

  const inputStyle: React.CSSProperties = {
    borderRadius: "var(--form-radius)",
    backgroundColor: "var(--form-surface)",
    color: "var(--form-text)",
    fontFamily: "var(--form-body-font)",
  };

  switch (field.type) {
    case "short_text": {
      const inputType =
        field.validation.format === "email"
          ? "email"
          : field.validation.format === "url"
            ? "url"
            : "text";
      return (
        <input
          ref={inputRef}
          id={`field-${field.id}`}
          type={inputType}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && onSubmitShortcut) {
              e.preventDefault();
              onSubmitShortcut();
            }
          }}
          placeholder={field.placeholder || "Type your answer here..."}
          maxLength={field.validation.maxLength ?? undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `error-${field.id}` : undefined}
          style={inputStyle}
          className={cn(
            "h-12 w-full border px-4 text-base outline-none transition-[border-color,box-shadow] duration-150",
            error
              ? "border-destructive ring-2 ring-destructive/20"
              : "border-current/15 focus:border-[var(--form-primary)] focus:ring-2 focus:ring-[var(--form-primary)]/20"
          )}
        />
      );
    }

    case "long_text": {
      return (
        <div className="space-y-1.5">
          <textarea
            ref={textareaRef}
            id={`field-${field.id}`}
            rows={4}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && onSubmitShortcut) {
                e.preventDefault();
                onSubmitShortcut();
              }
            }}
            placeholder={field.placeholder || "Write your answer here..."}
            maxLength={field.validation.maxLength ?? undefined}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `error-${field.id}` : undefined}
            style={inputStyle}
            className={cn(
              "w-full resize-y border p-4 text-base leading-relaxed outline-none transition-[border-color,box-shadow] duration-150",
              error
                ? "border-destructive ring-2 ring-destructive/20"
                : "border-current/15 focus:border-[var(--form-primary)] focus:ring-2 focus:ring-[var(--form-primary)]/20"
            )}
          />
          <div className="flex items-center justify-between text-xs opacity-60">
            <span>Press Ctrl/⌘ + Enter to continue</span>
            {field.validation.maxLength && (
              <span className="tabular-nums">
                {typeof value === "string" ? value.length : 0} /{" "}
                {field.validation.maxLength}
              </span>
            )}
          </div>
        </div>
      );
    }

    case "single_choice": {
      const choices = field.options.choices ?? [];
      const selected = typeof value === "string" ? value : "";
      return (
        <div
          role="radiogroup"
          aria-labelledby={`label-${field.id}`}
          className="grid gap-2.5"
        >
          {choices.map((choice, idx) => {
            const isSelected = selected === choice.label;
            const keyHint = CHOICE_KEYS[idx];
            return (
              <button
                key={choice.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onChange(choice.label)}
                style={{
                  borderRadius: "var(--form-radius)",
                  backgroundColor: isSelected
                    ? "var(--form-primary)"
                    : "var(--form-surface)",
                  color: isSelected
                    ? "var(--form-primary-fg)"
                    : "var(--form-text)",
                  borderColor: isSelected
                    ? "var(--form-primary)"
                    : "color-mix(in srgb, var(--form-text) 14%, transparent)",
                }}
                className="group flex w-full items-center gap-3 border px-4 py-3 text-left text-sm font-medium transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.985]"
              >
                {keyHint && (
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded border font-mono text-xs font-semibold",
                      isSelected
                        ? "border-current/40 bg-white/15"
                        : "border-current/20 opacity-75"
                    )}
                  >
                    {keyHint}
                  </span>
                )}
                <span className="flex-1">{choice.label}</span>
                {isSelected && (
                  <HugeiconsIcon icon={Tick02Icon} className="size-4 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      );
    }

    case "multiple_choice": {
      const choices = field.options.choices ?? [];
      const selectedList = Array.isArray(value) ? value : [];
      const toggleChoice = (label: string) => {
        if (selectedList.includes(label)) {
          onChange(selectedList.filter((item) => item !== label));
        } else {
          onChange([...selectedList, label]);
        }
      };

      return (
        <div
          role="group"
          aria-labelledby={`label-${field.id}`}
          className="grid gap-2.5"
        >
          {choices.map((choice, idx) => {
            const isChecked = selectedList.includes(choice.label);
            const keyHint = CHOICE_KEYS[idx];
            return (
              <button
                key={choice.id}
                type="button"
                role="checkbox"
                aria-checked={isChecked}
                onClick={() => toggleChoice(choice.label)}
                style={{
                  borderRadius: "var(--form-radius)",
                  backgroundColor: isChecked
                    ? "var(--form-primary)"
                    : "var(--form-surface)",
                  color: isChecked
                    ? "var(--form-primary-fg)"
                    : "var(--form-text)",
                  borderColor: isChecked
                    ? "var(--form-primary)"
                    : "color-mix(in srgb, var(--form-text) 14%, transparent)",
                }}
                className="flex w-full items-center gap-3 border px-4 py-3 text-left text-sm font-medium transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.985]"
              >
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded border font-mono text-xs font-semibold",
                    isChecked
                      ? "border-current/40 bg-white/15"
                      : "border-current/20 opacity-75"
                  )}
                >
                  {isChecked ? (
                    <HugeiconsIcon icon={Tick02Icon} className="size-3.5" />
                  ) : (
                    keyHint ?? ""
                  )}
                </span>
                <span className="flex-1">{choice.label}</span>
              </button>
            );
          })}
        </div>
      );
    }

    case "dropdown": {
      const choices = field.options.choices ?? [];
      const selected = typeof value === "string" ? value : "";
      return (
        <Select
          value={selected || null}
          onValueChange={(next) => onChange(next ? String(next) : null)}
        >
          <SelectTrigger
            id={`field-${field.id}`}
            style={inputStyle}
            className={cn(
              "h-12 w-full border px-4 text-base",
              error ? "border-destructive" : "border-current/15"
            )}
          >
            <SelectValue placeholder={field.placeholder || "Choose an option..."} />
          </SelectTrigger>
          <SelectContent>
            {choices.map((choice) => (
              <SelectItem key={choice.id} value={choice.label}>
                {choice.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    case "rating":
    case "nps": {
      const nps = field.type === "nps";
      const min = nps ? field.options.nps?.min ?? 0 : field.options.rating?.min ?? 1;
      const max = nps ? field.options.nps?.max ?? 10 : field.options.rating?.max ?? 5;
      const low = nps ? field.options.nps?.lowLabel : field.options.rating?.minLabel;
      const high = nps ? field.options.nps?.highLabel : field.options.rating?.maxLabel;
      const scores = Array.from({ length: max - min + 1 }, (_, i) => min + i);
      const selected = typeof value === "number" ? value : null;

      return (
        <div className="space-y-2.5">
          <div
            role="radiogroup"
            aria-labelledby={`label-${field.id}`}
            className="grid gap-2"
            style={{
              gridTemplateColumns: nps
                ? "repeat(auto-fit, minmax(2.5rem, 1fr))"
                : `repeat(${scores.length}, minmax(0, 1fr))`,
            }}
          >
            {scores.map((score) => {
              const isSelected = selected === score;
              return (
                <button
                  key={score}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onChange(score)}
                  style={{
                    borderRadius: "var(--form-radius)",
                    backgroundColor: isSelected
                      ? "var(--form-primary)"
                      : "var(--form-surface)",
                    color: isSelected
                      ? "var(--form-primary-fg)"
                      : "var(--form-text)",
                    borderColor: isSelected
                      ? "var(--form-primary)"
                      : "color-mix(in srgb, var(--form-text) 16%, transparent)",
                  }}
                  className="flex h-12 items-center justify-center border font-mono text-sm font-semibold tabular-nums transition-[transform,background-color,border-color,color] duration-150 ease-[var(--ease-out)] active:scale-95"
                >
                  {score}
                </button>
              );
            })}
          </div>
          {(low || high) && (
            <div className="flex items-center justify-between text-xs opacity-65">
              <span>{low}</span>
              <span>{high}</span>
            </div>
          )}
        </div>
      );
    }

    case "ranking": {
      const choices = [...new Set(field.options.choices?.map(({ label }) => label))];
      const ranked = Array.isArray(value) ? value.filter((item) => choices.includes(item)) : [];
      return (
        <div className="space-y-2" role="group" aria-labelledby={`label-${field.id}`}>
          {choices.map((_, index) => {
            const current = ranked[index];
            return (
              <label key={index} className="flex max-w-lg items-center gap-3">
                <span className="w-7 shrink-0">{index + 1}.</span>
                <select
                  aria-label={`Rank ${index + 1}`}
                  className="min-h-10 w-full rounded-md border px-2"
                  style={inputStyle}
                  disabled={index > ranked.length}
                  value={current ?? ""}
                  onChange={(event) => {
                    const choice = event.target.value;
                    onChange(choice ? [...ranked.slice(0, index), choice, ...ranked.slice(index + 1)] : ranked.slice(0, index));
                  }}
                >
                  <option value="">Select an option</option>
                  {choices.filter((choice) => choice === current || !ranked.includes(choice)).map((choice) => (
                    <option key={choice} value={choice}>{choice}</option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      );
    }

    case "matrix": {
      const matrix = field.options.matrix;
      const selected = Object.fromEntries(
        Object.entries(value && typeof value === "object" && !Array.isArray(value) ? value : {})
          .filter((entry): entry is [string, string] => typeof entry[1] === "string")
      );
      return (
        <div role="group" aria-labelledby={`label-${field.id}`} className="space-y-2">
          {matrix?.rows.map((row) => (
            <label key={row.id} className="grid items-center gap-2 sm:grid-cols-2">
              <span>{row.label}</span>
              <select
                className="min-h-10 w-full rounded-md border px-2"
                style={inputStyle}
                value={String(Object.entries(selected).find(([label]) => label === row.label)?.[1] ?? "")}
                onChange={(event) => {
                  const next = { ...selected, [row.label]: event.target.value };
                  onChange(Object.fromEntries(Object.entries(next).filter(([, answer]) => Boolean(answer))));
                }}
              >
                <option value="">Select an answer</option>
                {matrix.columns.map((column) => (
                  <option key={column.id} value={column.label}>{column.label}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      );
    }

    case "file_upload":
      return <FileUploadField key={field.id} {...{ field, formId, isPreview, value, error, onChange }} />;

    case "date": {
      return (
        <input
          ref={inputRef}
          id={`field-${field.id}`}
          type="date"
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `error-${field.id}` : undefined}
          style={inputStyle}
          className={cn(
            "h-12 w-full max-w-xs border px-4 text-base outline-none transition-[border-color,box-shadow] duration-150",
            error
              ? "border-destructive ring-2 ring-destructive/20"
              : "border-current/15 focus:border-[var(--form-primary)] focus:ring-2 focus:ring-[var(--form-primary)]/20"
          )}
        />
      );
    }

    case "number": {
      return (
        <input
          ref={inputRef}
          id={`field-${field.id}`}
          type="number"
          inputMode="decimal"
          value={
            value === null || value === undefined ? "" : String(value)
          }
          onChange={(e) => {
            const raw = e.target.value;
            onChange(raw === "" ? null : Number(raw));
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && onSubmitShortcut) {
              e.preventDefault();
              onSubmitShortcut();
            }
          }}
          min={field.validation.min ?? undefined}
          max={field.validation.max ?? undefined}
          placeholder={field.placeholder || "0"}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `error-${field.id}` : undefined}
          style={inputStyle}
          className={cn(
            "h-12 w-full max-w-xs border px-4 font-mono text-base tabular-nums outline-none transition-[border-color,box-shadow] duration-150",
            error
              ? "border-destructive ring-2 ring-destructive/20"
              : "border-current/15 focus:border-[var(--form-primary)] focus:ring-2 focus:ring-[var(--form-primary)]/20"
          )}
        />
      );
    }
  }
}

function FileUploadField({ field, formId, isPreview, value, error, onChange }: FieldRendererProps) {
  const [pending, setPending] = React.useState(false);
  const [uploadError, setUploadError] = React.useState("");
  const maxSizeMb = field.options.file?.maxSizeMb ?? 5;
  const accept = field.options.file?.accept ?? "image/*,application/pdf";

  async function selectFile(file: File) {
    setUploadError("");
    if (file.size === 0 || file.size > maxSizeMb * 1024 * 1024) {
      setUploadError(`Choose a non-empty file up to ${maxSizeMb} MB.`);
      return;
    }
    setPending(true);
    const metadata = { fileName: file.name, contentType: file.type, sizeBytes: file.size };
    try {
      if (isPreview) {
        onChange({ ...metadata, id: "preview-upload", url: "" });
      } else {
        const { upload } = await uploadsApi.create({
          ...metadata, formId, fieldId: field.id, dataBase64: await readFileAsBase64(file),
        });
        onChange(upload);
      }
    } catch (cause) {
      setUploadError(cause instanceof Error ? cause.message : "The upload failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <input
        id={`field-${field.id}`}
        type="file"
        accept={accept}
        disabled={pending}
        aria-labelledby={`label-${field.id}`}
        aria-invalid={Boolean(error || uploadError)}
        className="block max-w-full rounded-md border p-2"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void selectFile(file);
        }}
      />
      {pending && <p role="status">Uploading…</p>}
      {uploadError && <p role="alert" className="text-destructive">{uploadError}</p>}
      {value && typeof value === "object" && "fileName" in value && !pending && (
        <div className="flex items-center gap-3">
          <span>{value.fileName}</span>
          <button type="button" className="underline" onClick={() => onChange(null)}>Remove file</button>
        </div>
      )}
    </div>
  );
}
