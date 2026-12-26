import { HugeiconsIcon } from "@hugeicons/react";
import { RefreshIcon } from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { ApiClientError } from "@/client/lib/api";
import { formatDateTime } from "@/client/lib/utils";
import {
  useAutomationDeliveries,
  useRetryDelivery,
} from "../hooks/useAutomation";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import { Skeleton } from "@/client/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/client/components/ui/table";

interface DeliveryLogProps {
  formId: string;
}

const STATUS_LABEL: Record<string, string> = {
  delivered: "Terkirim",
  failed: "Gagal",
  pending: "Menunggu",
};

/**
 * Read-only log of the last 50 automation deliveries (webhooks + emails) so the
 * owner can inspect failures and HTTP status codes.
 */
export function DeliveryLog({ formId }: DeliveryLogProps) {
  const { data, isLoading, isFetching, refetch } = useAutomationDeliveries(formId);
  const retry = useRetryDelivery(formId);

  if (isLoading) {
    return <Skeleton className="h-40 w-full" />;
  }

  const deliveries = data?.deliveries ?? [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {deliveries.length} pengiriman terakhir
        </p>
        <Button
          size="sm"
          variant="outline"
          disabled={isFetching}
          onClick={() => void refetch()}
        >
          <HugeiconsIcon icon={RefreshIcon} className="size-3.5" />
          <span>Muat ulang</span>
        </Button>
      </div>

      {deliveries.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-4 text-center text-[11px] text-muted-foreground">
          Belum ada pengiriman. Log akan muncul setelah webhook atau email
          dijalankan.
        </p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Waktu</TableHead>
                <TableHead>Kanal</TableHead>
                <TableHead>Event</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>HTTP</TableHead>
                <TableHead>Error</TableHead>
                <TableHead>Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {deliveries.map((delivery) => (
                <TableRow key={delivery.id}>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {formatDateTime(delivery.createdAt)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {delivery.channel}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">
                    {delivery.event}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        delivery.status === "delivered"
                          ? "success"
                          : delivery.status === "failed"
                            ? "destructive"
                            : "secondary"
                      }
                    >
                      {STATUS_LABEL[delivery.status] ?? delivery.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs tabular-nums">
                    {delivery.statusCode ?? "—"}
                  </TableCell>
                  <TableCell className="max-w-52 truncate text-xs text-muted-foreground">
                    {delivery.error ?? "—"}
                  </TableCell>
                  <TableCell>
                    {/* Test deliveries have no submission, and the API rejects retrying them. */}
                    {delivery.status === "failed" && delivery.event !== "webhook.test" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={retry.isPending}
                        aria-label={`Coba lagi pengiriman ${delivery.event} ${formatDateTime(delivery.createdAt)}`}
                        onClick={() =>
                          retry.mutate(delivery.id, {
                            onSuccess: ({ delivery: updated }) =>
                              updated.status === "delivered"
                                ? toast.success("Pengiriman berhasil")
                                : toast.error("Pengiriman masih gagal", {
                                    description: updated.error ?? undefined,
                                  }),
                            onError: (error) =>
                              toast.error("Gagal mengulang pengiriman", {
                                description:
                                  error instanceof ApiClientError
                                    ? error.message
                                    : undefined,
                              }),
                          })
                        }
                      >
                        {retry.isPending && retry.variables === delivery.id
                          ? "Mengirim…"
                          : "Coba lagi"}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
