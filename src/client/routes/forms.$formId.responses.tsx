import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  Download01Icon,
  Edit02Icon,
  Globe02Icon,
  Shield01Icon,
} from "@hugeicons/core-free-icons";
import { api } from "@/client/lib/api";
import { formatRelativeDate } from "@/client/lib/utils";
import { useAuth } from "@/client/features/auth/hooks/useAuth";
import {
  useFormDetail,
  useFormsList,
} from "@/client/features/forms/hooks/useForms";
import {
  useSubmissionsAnalytics,
  useSubmissionsList,
} from "@/client/features/responses/hooks/useResponses";
import { AppShell } from "@/client/components/app-shell";
import { ResponsesAnalytics } from "@/client/features/responses/components/responses-analytics";
import { ResponsesTable } from "@/client/features/responses/components/responses-table";
import { FunnelAnalytics } from "@/client/features/responses/components/funnel-analytics";
import { AiSummaryCard } from "@/client/features/ai/components/ai-summary-card";
import { DeliveryLog } from "@/client/features/automation/components/delivery-log";
import { AbuseReportsPanel } from "@/client/features/reports/components/abuse-reports-panel";
import { Button } from "@/client/components/ui/button";
import { Skeleton } from "@/client/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/client/components/ui/tabs";

export const Route = createFileRoute("/forms/$formId/responses")({
  component: FormResponsesPage,
});

function FormResponsesPage() {
  const { formId } = Route.useParams();
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState(() => {
    const hash = window.location.hash;
    if (!hash.startsWith("#responses/")) return "";
    try { return decodeURIComponent(hash.slice("#responses/".length)); } catch { return ""; }
  });
  const [days, setDays] = React.useState(0);

  const { data: auth } = useAuth();
  const isAdmin = auth?.user?.role === "admin" || auth?.user?.role === "creator";
  const { data: formsList } = useFormsList(isAdmin);
  const { data: formRes, isLoading: formLoading } = useFormDetail(formId);
  const { data: listRes, isLoading: listLoading, isFetching: listFetching } = useSubmissionsList(
    formId,
    page,
    search,
    days
  );
  const { data: analyticsRes, isLoading: analyticsLoading } =
    useSubmissionsAnalytics(formId);

  if (!auth?.user || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <Button render={<Link to="/dashboard" />} nativeButton={false}>
          Return to Dashboard
        </Button>
      </div>
    );
  }

  const form = formRes?.form;

  return (
    <AppShell
      user={auth.user}
      title={form ? `${form.title} — Responses` : "Responses"}
      subtitle={form ? `/f/${form.slug}` : undefined}
      forms={formsList?.forms ?? []}
      headerActions={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            render={<Link to="/dashboard" />}
            nativeButton={false}
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} className="size-3.5" />
            <span className="hidden sm:inline">Forms</span>
          </Button>
          {form && (
            <Button
              size="sm"
              className="studio-glossy-pill rounded-xl border-0"
              render={
                <Link to="/builder/$formId" params={{ formId: form.id }} />
              }
              nativeButton={false}
            >
              <HugeiconsIcon icon={Edit02Icon} className="size-3.5" />
              <span className="hidden sm:inline">Edit Form</span>
            </Button>
          )}
        </div>
      }
    >
      {formLoading || !form ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-28 rounded-[20px]" />
            <Skeleton className="h-28 rounded-[20px]" />
            <Skeleton className="h-28 rounded-[20px]" />
          </div>
          <Skeleton className="h-72 rounded-[24px]" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary Stats (Nested Tray + Pure White Islands) */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="studio-tray p-2.5">
              <div className="flex items-center justify-between px-1.5 pt-0.5 pb-2">
                <span className="text-[12.5px] font-medium text-muted-foreground">
                  Total responses
                </span>
                <span className="studio-pill-lime rounded-md px-2 py-0.5 text-[11px] font-semibold">
                  Live
                </span>
              </div>
              <div className="studio-island px-4 py-3">
                <p className="text-[28px] leading-none font-semibold tracking-[-0.03em] text-foreground tabular-nums">
                  {analyticsRes?.totalSubmissions ?? form.submissionCount}
                </p>
              </div>
            </div>

            <div className="studio-tray p-2.5">
              <div className="flex items-center justify-between px-1.5 pt-0.5 pb-2">
                <span className="text-[12.5px] font-medium text-muted-foreground">
                  Latest submission
                </span>
                <span className="rounded-md bg-[var(--studio-island)] px-2 py-0.5 text-[11px] font-semibold text-muted-foreground shadow-xs">
                  D1 edge
                </span>
              </div>
              <div className="studio-island px-4 py-3">
                <p className="truncate text-[18px] leading-snug font-semibold text-foreground">
                  {analyticsRes?.latestSubmittedAt
                    ? formatRelativeDate(analyticsRes.latestSubmittedAt)
                    : "No responses yet"}
                </p>
              </div>
            </div>

            <div className="studio-tray p-2.5">
              <div className="flex items-center justify-between px-1.5 pt-0.5 pb-2">
                <span className="text-[12.5px] font-medium text-muted-foreground">
                  Access rule
                </span>
                <span
                  className={
                    form.requireGoogleLogin
                      ? "studio-pill-lime rounded-md px-2 py-0.5 text-[11px] font-semibold"
                      : "rounded-md bg-[var(--studio-island)] px-2 py-0.5 text-[11px] font-semibold text-muted-foreground shadow-xs"
                  }
                >
                  {form.requireGoogleLogin ? "Verified" : "Open"}
                </span>
              </div>
              <div className="studio-island flex items-center justify-between px-4 py-2.5">
                <p className="text-[15px] font-semibold text-foreground">
                  {form.requireGoogleLogin ? "Google sign-in" : "Public Form"}
                </p>
                <span className="grid size-8 place-items-center rounded-xl bg-[#f3ecff] text-[#7c3aed] dark:bg-violet-500/18 dark:text-violet-400">
                  <HugeiconsIcon
                    icon={form.requireGoogleLogin ? Shield01Icon : Globe02Icon}
                    className="size-4.5"
                  />
                </span>
              </div>
            </div>
          </div>

          <Tabs defaultValue={window.location.hash.startsWith("#responses") ? "table" : window.location.hash === "#funnel" ? "funnel" : "analytics"}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList className="max-w-full overflow-x-auto">
                <TabsTrigger value="analytics">Summary Charts</TabsTrigger>
                <TabsTrigger value="funnel">Funnel</TabsTrigger>
                <TabsTrigger value="table">
                  All Responses ({listRes?.total ?? form.submissionCount})
                </TabsTrigger>
                <TabsTrigger value="reports">Laporan</TabsTrigger>
              </TabsList>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  render={
                    <a
                      href={api.submissions.exportUrl(form.id, "csv")}
                      download
                    />
                  }
                  nativeButton={false}
                >
                  <HugeiconsIcon icon={Download01Icon} className="size-3.5" />
                  <span>Export CSV</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  render={
                    <a
                      href={api.submissions.exportUrl(form.id, "json")}
                      download
                    />
                  }
                  nativeButton={false}
                >
                  <HugeiconsIcon icon={Download01Icon} className="size-3.5" />
                  <span>Export JSON</span>
                </Button>
              </div>
            </div>

            <TabsContent value="analytics" className="space-y-4 pt-2">
              {analyticsLoading ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <Skeleton className="h-52 rounded-xl" />
                  <Skeleton className="h-52 rounded-xl" />
                </div>
              ) : (
                <>
                  <ResponsesAnalytics
                    totalSubmissions={analyticsRes?.totalSubmissions ?? 0}
                    dailyTimeline={analyticsRes?.dailyTimeline ?? []}
                    fields={analyticsRes?.fields ?? []}
                  />
                  {auth?.user?.role === "admin" && <AiSummaryCard
                    formId={form.id}
                    hasResponses={(analyticsRes?.totalSubmissions ?? 0) > 0}
                  />}
                </>
              )}
            </TabsContent>

            <TabsContent value="funnel" className="space-y-4 pt-2">
              <FunnelAnalytics formId={form.id} />
              {auth?.user?.role === "admin" && <DeliveryLog formId={form.id} />}
            </TabsContent>

            <TabsContent value="table" className="pt-2">
              {listLoading ? (
                <Skeleton className="h-64 rounded-xl" />
              ) : (
                <ResponsesTable
                  formId={form.id}
                  fields={form.fields}
                  submissions={listRes?.submissions ?? []}
                  page={listRes?.page ?? 1}
                  totalPages={listRes?.totalPages ?? 1}
                  total={listRes?.total ?? 0}
                  onPageChange={setPage}
                  search={search}
                  onSearchChange={(value) => { setPage(1); setSearch(value); }}
                  loading={listFetching}
                  days={days}
                  onDaysChange={(value) => { setPage(1); setDays(value); }}
                />
              )}
            </TabsContent>

            <TabsContent value="reports" className="pt-2">
              <AbuseReportsPanel formId={form.id} />
            </TabsContent>
          </Tabs>
        </div>
      )}
    </AppShell>
  );
}
