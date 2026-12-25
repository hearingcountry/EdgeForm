import { HugeiconsIcon } from "@hugeicons/react";
import {
  Analytics01Icon,
  ArrowDown01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import type { FunnelAnalytics } from "@/shared/schemas/funnel.schema";
import { Skeleton } from "@/client/components/ui/skeleton";
import { useFunnelAnalytics } from "../hooks/useFunnel";

interface FunnelAnalyticsProps {
  formId: string;
}

interface Stage {
  key: "opened" | "started" | "completed";
  label: string;
  value: number;
  hint: string;
}

/**
 * Visualises the "opened -> started -> completed" funnel plus the per-question
 * drop-off, so the owner can see exactly where respondents stop.
 */
export function FunnelAnalytics({ formId }: FunnelAnalyticsProps) {
  const { data, isLoading, isError } = useFunnelAnalytics(formId);

  if (isLoading) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-52 rounded-xl" />
        <Skeleton className="h-52 rounded-xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <p role="alert" className="studio-tray p-4 text-sm text-muted-foreground">
        Analitik funnel gagal dimuat. Coba muat ulang halaman.
      </p>
    );
  }

  if (!data) return null;

  const stages: Stage[] = [
    {
      key: "opened",
      label: "Membuka form",
      value: data.opened,
      hint: "Pengunjung yang membuka form",
    },
    {
      key: "started",
      label: "Mulai menjawab",
      value: data.started,
      hint: "Pengunjung yang mulai menjawab",
    },
    {
      key: "completed",
      label: "Selesai",
      value: data.completed,
      hint: "Respons yang berhasil dikirim",
    },
  ];

  const maxValue = Math.max(1, ...stages.map((stage) => stage.value));
  const gapNote =
    data.submissionGap > 0
      ? `${data.submissionGap} kiriman tanpa sesi terlacak (telemetri gagal atau diblokir browser).`
      : data.submissionGap < 0
        ? `${-data.submissionGap} sesi selesai tanpa kiriman tersimpan (respons dihapus).`
        : "Sesi selesai cocok dengan kiriman tersimpan.";

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Funnel stages */}
      <section className="studio-tray p-2.5">
        <div className="flex items-center justify-between px-1.5 pt-0.5 pb-2">
          <span className="text-[12.5px] font-medium text-muted-foreground">
            Corong converter
          </span>
          <span className="studio-pill-lime rounded-md px-2 py-0.5 text-[11px] font-semibold">
            {data.overallConversionRate}%
          </span>
        </div>

        <div className="studio-island space-y-4 px-4 py-4">
          {stages.map((stage, index) => {
            const width = Math.max(
              8,
              Math.round((stage.value / maxValue) * 100)
            );
            const previous = index > 0 ? stages[index - 1]!.value : null;
            const stepRate =
              previous && previous > 0
                ? Math.round((stage.value / previous) * 1000) / 10
                : null;

            return (
              <div key={stage.key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-foreground">{stage.label}</span>
                  <span className="font-mono tabular-nums text-muted-foreground">
                    {stage.value}
                    {stepRate !== null && (
                      <span className="ml-1.5 text-[11px] opacity-75">
                        ({stepRate}% dari tahap sebelumnya)
                      </span>
                    )}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-[var(--ef-accent)] transition-[width] duration-300"
                    style={{ width: `${width}%` }}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">{stage.hint}</p>
              </div>
            );
          })}

          <div className="grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
            <div>
              <p className="font-mono text-lg font-semibold tabular-nums text-foreground">
                {data.totalVisitors}
              </p>
              <p className="text-[11px] text-muted-foreground">Pengunjung</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold tabular-nums text-foreground">
                {data.openToStartRate}%
              </p>
              <p className="text-[11px] text-muted-foreground">Buka → mulai</p>
            </div>
            <div>
              <p className="font-mono text-lg font-semibold tabular-nums text-foreground">
                {data.startToCompleteRate}%
              </p>
              <p className="text-[11px] text-muted-foreground">Mulai → selesai</p>
            </div>
          </div>

          <p className="border-t border-border pt-3 text-[11px] leading-relaxed text-muted-foreground">
            {data.submissions} kiriman tersimpan. {gapNote} Preview builder dan
            form draft tidak dihitung. Tab yang kembali dan lanjut menjawab tidak
            dihitung berhenti.
          </p>
        </div>
      </section>

      {/* Per-question drop-off */}
      <section className="studio-tray p-2.5">
        <div className="flex items-center justify-between px-1.5 pt-0.5 pb-2">
          <span className="text-[12.5px] font-medium text-muted-foreground">
            Di mana responden berhenti
          </span>
          <span className="rounded-md bg-[var(--studio-island)] px-2 py-0.5 text-[11px] font-semibold text-muted-foreground shadow-xs">
            {data.abandoned} berhenti
          </span>
        </div>

        <div className="studio-island space-y-3 px-4 py-4">
          {data.steps.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Belum ada data funnel untuk form ini.
            </p>
          ) : (
            data.steps.map((step, index) => {
              const dropRate =
                step.answered > 0
                  ? Math.round((step.dropped / step.answered) * 100)
                  : 0;
              const isLast = index === data.steps.length - 1;

              return (
                <div key={step.fieldId} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate font-medium text-foreground">
                      {index + 1}. {step.label}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-muted-foreground">
                      {step.answered} mencapai pertanyaan
                      {!isLast && step.dropped > 0 && (
                        <span className="ml-1.5 text-[11px] text-destructive">
                          {dropRate}% berhenti
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-emerald-500/70"
                      style={{
                        width: `${Math.round(
                          (step.continued / Math.max(1, step.answered)) * 100
                        )}%`,
                      }}
                    />
                    <div
                      className="h-full bg-destructive/60"
                      style={{
                        width: `${Math.round(
                          (step.dropped / Math.max(1, step.answered)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <HugeiconsIcon icon={Tick02Icon} className="size-3 text-emerald-500" />
              lanjut
            </span>
            <span className="inline-flex items-center gap-1.5">
              <HugeiconsIcon icon={ArrowDown01Icon} className="size-3 text-destructive" />
              berhenti
            </span>
            <span className="inline-flex items-center gap-1.5">
              <HugeiconsIcon icon={Analytics01Icon} className="size-3" />
              based on event funnel
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
