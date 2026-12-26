import * as React from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AiMagicIcon,
  CheckmarkCircle02Icon,
  Refresh01Icon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import type { AiGeneratedForm } from "@/shared/schemas/ai.schema";
import { ApiClientError } from "@/client/lib/api";
import { FIELD_TYPE_MAP } from "@/client/features/builder/components/field-type-meta";
import { useGenerateForm } from "../hooks/useAi";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/client/components/ui/dialog";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";
import { Textarea } from "@/client/components/ui/textarea";
import { Badge } from "@/client/components/ui/badge";
import { Separator } from "@/client/components/ui/separator";

interface AiGenerateFormDialogProps {
  formId: string;
  /**
   * Called when the owner accepts the draft. The orchestrator wires this to the
   * builder (add fields / replace the form) so the dialog stays decoupled.
   */
  onApply: (draft: AiGeneratedForm) => void;
  trigger?: React.ReactElement;
}

/**
 * "Buat form dengan AI" dialog. Generates a draft from a natural-language brief
 * and lets the owner review it before anything is saved.
 */
export function AiGenerateFormDialog({
  formId,
  onApply,
  trigger,
}: AiGenerateFormDialogProps) {
  const generateForm = useGenerateForm(formId);
  const [open, setOpen] = React.useState(false);
  const [prompt, setPrompt] = React.useState("");
  const [questionCount, setQuestionCount] = React.useState(6);
  const [draft, setDraft] = React.useState<AiGeneratedForm | null>(null);
  const [meta, setMeta] = React.useState<{ provider: string; model: string } | null>(
    null
  );
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      setError(null);
    }
  }, [open]);

  const resetDraft = () => {
    setDraft(null);
    setMeta(null);
    setError(null);
  };

  const handleGenerate = async () => {
    const trimmed = prompt.trim();
    if (trimmed.length < 8) {
      setError("Tulis deskripsi minimal 8 karakter agar AI punya konteks.");
      return;
    }
    setError(null);
    try {
      const result = await generateForm.mutateAsync({
        prompt: trimmed,
        questionCount,
      });
      setDraft(result.draft);
      setMeta({ provider: result.provider, model: result.model });
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Gagal membuat draf form dengan AI."
      );
    }
  };

  const handleApply = () => {
    if (!draft) return;
    onApply(draft);
    toast.success("Draf AI diterapkan ke form. Periksa lalu simpan.");
    setOpen(false);
    setPrompt("");
    resetDraft();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) resetDraft();
      }}
    >
      <DialogTrigger
        render={
          trigger ?? (
            <Button variant="outline" size="sm" aria-label="Buat dengan AI">
              <HugeiconsIcon icon={AiMagicIcon} className="size-3.5" />
              <span className="hidden sm:inline">Buat dengan AI</span>
            </Button>
          )
        }
      />
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HugeiconsIcon icon={AiMagicIcon} className="size-4" />
            Buat form dengan AI
          </DialogTitle>
          <DialogDescription>
            Jelaskan form yang kamu inginkan dalam bahasa sehari-hari. AI akan
            menyusun draf pertanyaan yang bisa kamu tinjau sebelum disimpan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ai-prompt">Deskripsi form</Label>
            <Textarea
              id="ai-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Contoh: Survei kepuasan pelanggan untuk toko kopi lokal, tanyakan kualitas rasa, pelayanan, harga, dan seberapa mungkin mereka merekomendasikan ke teman."
              maxLength={2000}
              rows={4}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ai-question-count">Jumlah pertanyaan</Label>
            <Input
              id="ai-question-count"
              type="number"
              min={1}
              max={30}
              value={questionCount}
              onChange={(e) => {
                const next = Number(e.target.value);
                setQuestionCount(
                  Number.isFinite(next)
                    ? Math.min(30, Math.max(1, Math.round(next)))
                    : 6
                );
              }}
              className="w-28"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2">
            <Button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={generateForm.isPending}
            >
              <HugeiconsIcon icon={SparklesIcon} className="size-3.5" />
              <span>{generateForm.isPending ? "Menyusun..." : "Buat draf"}</span>
            </Button>
            {draft && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetDraft}
                disabled={generateForm.isPending}
              >
                <HugeiconsIcon icon={Refresh01Icon} className="size-3.5" />
                <span>Reset</span>
              </Button>
            )}
          </div>

          {draft && (
            <>
              <Separator />
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {draft.title}
                    </p>
                    {draft.description && (
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {draft.description}
                      </p>
                    )}
                  </div>
                  {meta && (
                    <Badge variant="secondary" className="shrink-0 font-mono text-[10px]">
                      {meta.provider}
                    </Badge>
                  )}
                </div>

                <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                  {draft.fields.map((field, index) => {
                    const def = FIELD_TYPE_MAP[field.type];
                    const choiceCount = field.options.choices?.length ?? 0;
                    return (
                      <div
                        key={`${field.type}-${index}`}
                        className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/30 p-2.5"
                      >
                        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border border-border bg-background text-[10px] font-semibold text-muted-foreground tabular-nums">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-foreground">
                            {field.label}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {def?.label ?? field.type}
                            {choiceCount > 0 ? ` · ${choiceCount} pilihan` : ""}
                            {field.isRequired ? " · wajib" : ""}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
          >
            Batal
          </Button>
          <Button type="button" onClick={handleApply} disabled={!draft}>
            <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-3.5" />
            <span>Simpan ke form</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
