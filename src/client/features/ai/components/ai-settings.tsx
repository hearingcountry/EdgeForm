import * as React from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { AiMagicIcon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import type { AiConfig, AiProvider } from "@/shared/schemas/automation.schema";
import { DEFAULT_AI_CONFIG } from "@/shared/schemas/automation.schema";
import { ApiClientError } from "@/client/lib/api";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";
import { Switch } from "@/client/components/ui/switch";
import { Separator } from "@/client/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";
import { useAiConfig, useSaveAiConfig } from "../hooks/useAi";

const PROVIDER_OPTIONS: Array<{ value: AiProvider; label: string }> = [
  { value: "auto", label: "Otomatis (Workers AI, lalu API key)" },
  { value: "workers-ai", label: "Workers AI" },
  { value: "openai", label: "OpenAI-compatible" },
  { value: "off", label: "Nonaktif" },
];

const SETUP_MESSAGES: Record<Exclude<AiProvider, "off">, string> = {
  auto: "Tambahkan binding AI di wrangler.jsonc atau atur OPENAI_API_KEY.",
  "workers-ai": "Tambahkan binding AI di wrangler.jsonc untuk menggunakan Workers AI.",
  openai: "Atur OPENAI_API_KEY untuk menggunakan provider OpenAI-compatible.",
};

interface AiSettingsProps {
  formId: string;
}

/**
 * AI configuration panel for the builder Settings tab. Loads the per-form AI
 * config and persists changes to `forms.ai_json`.
 */
export function AiSettings({ formId }: AiSettingsProps) {
  const { data, isLoading, isError } = useAiConfig(formId);
  const saveConfig = useSaveAiConfig(formId);
  const [draft, setDraft] = React.useState<AiConfig>(DEFAULT_AI_CONFIG);
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    if (data?.config && !loaded) {
      setDraft(data.config);
      setLoaded(true);
    }
  }, [data?.config, loaded]);

  React.useEffect(() => {
    // Reload the local draft when switching forms.
    setLoaded(false);
  }, [formId]);

  const setupMessage =
    draft.enabled &&
    draft.provider !== "off" &&
    data?.config.provider === draft.provider &&
    !data.available
      ? SETUP_MESSAGES[draft.provider]
      : null;

  const patch = (partial: Partial<AiConfig>) =>
    setDraft((prev) => ({ ...prev, ...partial }));

  const handleSave = async () => {
    try {
      await saveConfig.mutateAsync(draft);
      toast.success("Pengaturan AI disimpan.");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Gagal menyimpan pengaturan AI."
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 rounded-lg border border-border p-3">
        <div>
          <Label htmlFor="ai-enabled-switch" className="flex items-center gap-1.5">
            <HugeiconsIcon icon={AiMagicIcon} className="size-3.5" />
            Aktifkan fitur AI
          </Label>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            Mengaktifkan pembuatan form dari prompt dan ringkasan jawaban.
          </p>
        </div>
        <Switch
          id="ai-enabled-switch"
          checked={draft.enabled}
          onCheckedChange={(checked) => patch({ enabled: checked })}
        />
      </div>

      <div className="space-y-1.5">
        <Label>Provider</Label>
        <Select
          value={draft.provider}
          onValueChange={(val) => val && patch({ provider: val as AiProvider })}
        >
          <SelectTrigger size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PROVIDER_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="ai-model">Model</Label>
        <Input
          id="ai-model"
          value={draft.model}
          placeholder="Biarkan kosong untuk default provider"
          onChange={(e) => patch({ model: e.target.value })}
        />
      </div>

      <div className="flex items-center justify-between rounded-lg border border-border p-3">
        <div>
          <Label htmlFor="ai-generate-switch">Buat form dari prompt</Label>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Tampilkan tombol "Buat dengan AI" di builder
          </p>
        </div>
        <Switch
          id="ai-generate-switch"
          checked={draft.generateForms}
          onCheckedChange={(checked) => patch({ generateForms: checked })}
        />
      </div>

      <div className="flex items-center justify-between rounded-lg border border-border p-3">
        <div>
          <Label htmlFor="ai-summarize-switch">Ringkas jawaban</Label>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Izinkan ringkasan AI di halaman respons
          </p>
        </div>
        <Switch
          id="ai-summarize-switch"
          checked={draft.summarizeAnswers}
          onCheckedChange={(checked) => patch({ summarizeAnswers: checked })}
        />
      </div>

      {setupMessage && (
        <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
          {setupMessage}
        </p>
      )}

      {isError && (
        <p role="alert" className="text-xs text-destructive">
          Pengaturan AI gagal dimuat. Coba muat ulang halaman.
        </p>
      )}

      <Separator />

      <Button
        type="button"
        size="sm"
        className="w-full"
        onClick={() => void handleSave()}
        disabled={saveConfig.isPending || isLoading || isError}
      >
        {saveConfig.isPending ? "Menyimpan..." : "Simpan pengaturan AI"}
      </Button>
    </div>
  );
}
