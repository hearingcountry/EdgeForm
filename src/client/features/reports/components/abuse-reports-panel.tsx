import { HugeiconsIcon } from "@hugeicons/react";
import { RefreshIcon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { ApiClientError } from "@/client/lib/api";
import { formatDateTime } from "@/client/lib/utils";
import type { AbuseReport } from "@/client/lib/api-reports";
import type {
  AbuseReportReason,
  AbuseReportStatus,
} from "@/shared/schemas/report.schema";
import {
  useAbuseReports,
  useUpdateAbuseReportStatus,
} from "../hooks/useReports";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/client/components/ui/card";
import { Skeleton } from "@/client/components/ui/skeleton";

interface AbuseReportsPanelProps {
  formId: string;
}

const REASON_LABEL: Record<AbuseReportReason, string> = {
  spam: "Spam",
  scam: "Penipuan",
  harassment: "Pelecehan",
  illegal: "Melanggar hukum",
  other: "Lainnya",
};

const STATUS_LABEL: Record<AbuseReportStatus, string> = {
  open: "Terbuka",
  reviewed: "Ditinjau",
  dismissed: "Diabaikan",
};

const STATUS_ACTIONS: { value: AbuseReportStatus; label: string }[] = [
  { value: "open", label: "Buka kembali" },
  { value: "reviewed", label: "Tandai ditinjau" },
  { value: "dismissed", label: "Abaikan" },
];

/**
 * Owner/admin list of abuse reports for one form. The reporter's IP is never
 * sent by the API, so it is not shown here either.
 */
export function AbuseReportsPanel({ formId }: AbuseReportsPanelProps) {
  const { data, isLoading, isError, isFetching, refetch } = useAbuseReports(formId);
  const update = useUpdateAbuseReportStatus(formId);

  const handleStatus = (report: AbuseReport, status: AbuseReportStatus) =>
    update.mutate(
      { reportId: report.id, status },
      {
        onSuccess: () => toast.success(`Laporan ditandai “${STATUS_LABEL[status]}”`),
        onError: (error) =>
          toast.error("Gagal memperbarui laporan", {
            description: error instanceof ApiClientError ? error.message : undefined,
          }),
      }
    );

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle>Laporan penyalahgunaan</CardTitle>
          <CardDescription>
            Laporan dari responden untuk formulir ini. Alamat IP pelapor tidak ditampilkan.
          </CardDescription>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={isFetching}
          onClick={() => void refetch()}
        >
          <HugeiconsIcon icon={RefreshIcon} className="size-3.5" />
          <span>Muat ulang</span>
        </Button>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : isError ? (
          <p role="alert" className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
            Laporan belum bisa dimuat. Coba muat ulang.
          </p>
        ) : !data?.reports.length ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
            Belum ada laporan untuk formulir ini.
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {data.reports.map((report) => (
              <li key={report.id} className="space-y-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{REASON_LABEL[report.reason]}</Badge>
                  <Badge
                    variant={
                      report.status === "open"
                        ? "warning"
                        : report.status === "reviewed"
                          ? "success"
                          : "secondary"
                    }
                  >
                    {STATUS_LABEL[report.status]}
                  </Badge>
                  <time className="text-xs text-muted-foreground" dateTime={new Date(report.createdAt).toISOString()}>
                    {formatDateTime(report.createdAt)}
                  </time>
                </div>
                <p className="text-sm whitespace-pre-wrap break-words text-foreground">
                  {report.details || "Tanpa rincian."}
                </p>
                <div className="flex flex-wrap gap-2">
                  {STATUS_ACTIONS.filter((action) => action.value !== report.status).map(
                    (action) => (
                      <Button
                        key={action.value}
                        size="sm"
                        variant="outline"
                        disabled={update.isPending}
                        aria-label={`${action.label} — laporan ${REASON_LABEL[report.reason]}, ${formatDateTime(report.createdAt)}`}
                        onClick={() => handleStatus(report, action.value)}
                      >
                        {update.isPending && update.variables?.reportId === report.id && update.variables.status === action.value
                          ? "Menyimpan…"
                          : action.label}
                      </Button>
                    )
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
