import { HugeiconsIcon } from "@hugeicons/react";
import {
  AiSparklesIcon,
  Refresh01Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { formatDateTime } from "@/client/lib/utils";
import { ApiClientError } from "@/client/lib/api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/client/components/ui/card";
import { Button } from "@/client/components/ui/button";
import { Badge } from "@/client/components/ui/badge";
import { Skeleton } from "@/client/components/ui/skeleton";
import { useAiSummary, useSummarizeAnswers } from "../hooks/useAi";

interface AiSummaryCardProps {
  formId: string;
  /** Disables the generate action when there are no responses yet. */
  hasResponses?: boolean;
}

/**
 * AI summary card for the Responses page. Shows the cached summary and lets the
 * owner regenerate it from the latest answers.
 */
export function AiSummaryCard({ formId, hasResponses = true }: AiSummaryCardProps) {
  const { data, isLoading } = useAiSummary(formId);
  const summarize = useSummarizeAnswers(formId);

  const summary = data?.summary ?? null;

  const handleRegenerate = async () => {
    try {
      await summarize.mutateAsync({ submissionIds: [] });
      toast.success("Ringkasan AI diperbarui.");
    } catch (err) {
      toast.error(
        err instanceof ApiClientError
          ? err.message
          : "Gagal membuat ringkasan AI."
      );
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-sm">
              <HugeiconsIcon icon={AiSparklesIcon} className="size-4" />
              Ringkasan AI
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">
              {summary
                ? `Dibuat ${formatDateTime(summary.generatedAt)}`
                : "Belum ada ringkasan untuk form ini."}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {summary?.stale && (
              <Badge variant="warning" className="text-[10px]">
                Usang
              </Badge>
            )}
            {summary && (
              <Badge variant="secondary" className="font-mono text-[10px]">
                {summary.provider}
                {summary.model ? ` · ${summary.model}` : ""}
              </Badge>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleRegenerate()}
              disabled={summarize.isPending || !hasResponses}
            >
              <HugeiconsIcon icon={Refresh01Icon} className="size-3.5" />
              <span>
                {summarize.isPending
                  ? "Menyusun..."
                  : summary
                    ? "Ringkas ulang"
                    : "Buat ringkasan"}
              </span>
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        ) : summary ? (
          <>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
              {summary.summary}
            </p>
            <div className="mt-3 space-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
              {summary.coverage ? (
                <>
                  <p>
                    Dibuat dari {summary.coverage.sampleSize} respons (
                    {summary.coverage.answerCount} jawaban). Form memiliki{" "}
                    {summary.coverage.responseCount} respons saat dibuat.
                  </p>
                  <p className="break-words">
                    Field:{" "}
                    {summary.coverage.fieldLabels.length > 0
                      ? summary.coverage.fieldLabels.join(", ")
                      : "tidak ada jawaban yang dipakai"}
                  </p>
                </>
              ) : (
                <p>Cakupan tidak tercatat untuk ringkasan lama.</p>
              )}
              {summary.stale && (
                <p role="status" className="text-foreground">
                  Respons berubah sejak ringkasan dibuat. Ringkas ulang untuk memperbarui.
                </p>
              )}
            </div>
          </>
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground">
            {hasResponses
              ? "Buat ringkasan untuk melihat tema utama, insight, dan rekomendasi dari jawaban responden."
              : "Ringkasan tersedia setelah form menerima respons pertama."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
