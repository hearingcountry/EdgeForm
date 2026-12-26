import * as React from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Copy01Icon,
  Delete02Icon,
  EyeIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import type { FormField, SubmissionRecord } from "@/shared/types";
import { formatDateTime } from "@/client/lib/utils";
import { useDeleteSubmission, useUpdateSubmissionStatus } from "../hooks/useResponses";
import { Card } from "@/client/components/ui/card";
import { Input } from "@/client/components/ui/input";
import { Button } from "@/client/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/client/components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/client/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/client/components/ui/alert-dialog";

interface ResponsesTableProps {
  formId: string;
  fields: FormField[];
  submissions: SubmissionRecord[];
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
  search: string;
  onSearchChange: (search: string) => void;
  loading: boolean;
  days: number;
  onDaysChange: (days: number) => void;
}

function formatAnswerPreview(val: unknown): string {
  if (val === null || val === undefined || val === "") return "—";
  if (Array.isArray(val)) return val.length ? val.join(", ") : "—";
  return String(val);
}

export function ResponsesTable({
  formId,
  fields,
  submissions,
  page,
  totalPages,
  total,
  onPageChange,
  search,
  onSearchChange,
  loading,
  days,
  onDaysChange,
}: ResponsesTableProps) {
  const [selected, setSelected] = React.useState<SubmissionRecord | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<SubmissionRecord | null>(null);
  const deleteSubmission = useDeleteSubmission(formId);
  const updateStatus = useUpdateSubmissionStatus(formId);
  const changeStatus = (id: string, status: { isRead?: boolean; isStarred?: boolean; isDone?: boolean }) => {
    updateStatus.mutate({ id, status }, { onError: () => toast.error("Could not update response status") });
  };

  const previewFields = fields.slice(0, 3);

  const filtered = submissions;

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSubmission.mutateAsync(deleteTarget.id);
      toast.success("Response deleted");
      if (selected?.id === deleteTarget.id) setSelected(null);
      setDeleteTarget(null);
    } catch {
      toast.error("Failed to delete response");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <HugeiconsIcon
            icon={Search01Icon}
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search all responses..."
            aria-label="Search all responses"
            className="pl-9"
          />
        </div>
        <select aria-label="Response date range" value={days} onChange={(event) => onDaysChange(Number(event.target.value))} className="rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground">
          <option value={0}>All time</option>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
        </select>
        <p className="text-xs text-muted-foreground tabular-nums">
          {loading ? "Updating results…" : `Showing ${filtered.length} on this page · ${total} matching responses`}
        </p>
      </div>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 text-center">
            <p className="text-sm font-medium text-foreground">
              {search || days ? "No matching responses" : "No responses yet"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {!search && !days
                ? "Once respondents submit your form, every entry will appear here."
                : "Try clearing your search filter."}
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Submitted</TableHead>
                <TableHead>Respondent</TableHead>
                {previewFields.map((field) => (
                  <TableHead key={field.id} className="max-w-48 truncate">
                    {field.label}
                  </TableHead>
                ))}
                <TableHead className="w-24 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((sub) => (
                <TableRow
                  key={sub.id}
                  onClick={() => setSelected(sub)}
                  className="cursor-pointer"
                >
                  <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground tabular-nums">
                    {formatDateTime(sub.submittedAt)}
                  </TableCell>
                  <TableCell>
                    {sub.respondentEmail ? (
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">
                          {sub.respondentName || sub.respondentEmail}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {sub.respondentEmail}
                        </p>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        Anonymous
                      </span>
                    )}
                  </TableCell>
                  {previewFields.map((field) => (
                    <TableCell
                      key={field.id}
                      className="max-w-52 truncate text-xs text-foreground/90"
                    >
                      {formatAnswerPreview(sub.answers[field.id]?.value)}
                    </TableCell>
                  ))}
                  <TableCell
                    className="text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1">
                      <Button variant="ghost" size="sm" disabled={updateStatus.isPending} aria-pressed={!!sub.isRead} onClick={() => changeStatus(sub.id, { isRead: !sub.isRead })}>{sub.isRead ? "Read" : "Unread"}</Button>
                      <Button variant="ghost" size="sm" disabled={updateStatus.isPending} aria-pressed={!!sub.isStarred} onClick={() => changeStatus(sub.id, { isStarred: !sub.isStarred })}>{sub.isStarred ? "Starred" : "Star"}</Button>
                      <Button variant="ghost" size="sm" disabled={updateStatus.isPending} aria-pressed={!!sub.isDone} onClick={() => changeStatus(sub.id, { isDone: !sub.isDone })}>{sub.isDone ? "Done" : "Mark done"}</Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setSelected(sub)}
                        aria-label="Inspect submission"
                      >
                        <HugeiconsIcon icon={EyeIcon} className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setDeleteTarget(sub)}
                        aria-label="Delete submission"
                      >
                        <HugeiconsIcon icon={Delete02Icon} className="size-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            Previous
          </Button>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </Button>
        </div>
      )}

      {/* Detail Slide-over Sheet */}
      <Sheet open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent side="right" className="overflow-y-auto">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>Submission Details</SheetTitle>
                <SheetDescription>
                  {formatDateTime(selected.submittedAt)}
                  {selected.respondentEmail
                    ? ` · ${selected.respondentEmail}`
                    : " · Anonymous"}
                </SheetDescription>
                <div className="pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-xs"
                    onClick={async () => {
                      await navigator.clipboard.writeText(
                        JSON.stringify(selected, null, 2)
                      );
                      toast.success("Submission JSON copied");
                    }}
                  >
                    <HugeiconsIcon icon={Copy01Icon} className="size-3.5" />
                    <span>Copy JSON</span>
                  </Button>
                </div>
              </SheetHeader>
              <div className="space-y-4 p-5">
                {Object.values(selected.answers).map((entry) => (
                  <div
                    key={entry.fieldId}
                    className="space-y-1 rounded-lg border border-border bg-muted/25 p-3.5"
                  >
                    <p className="text-xs font-medium text-muted-foreground">
                      {entry.label}
                    </p>
                    <p className="text-sm whitespace-pre-wrap text-foreground">
                      {formatAnswerPreview(entry.value)}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this response?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the submission from D1. If Google 1-account
              limiting is enabled, this respondent will be allowed to submit again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteSubmission.isPending}
              onClick={handleConfirmDelete}
            >
              {deleteSubmission.isPending ? "Deleting..." : "Delete response"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
