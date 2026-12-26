import { PILOT } from "@/shared/pilot";
import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { MotionConfig, motion } from "motion/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowRight01Icon,
  BarChartIcon,
  Copy01Icon,
  Delete02Icon,
  Download01Icon,
  Edit02Icon,
  File01Icon,
  FileImportIcon,
  Globe02Icon,
  Link01Icon,
  MoreVerticalIcon,
  Search01Icon,
  Shield01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import type { FormSummary, StarterTemplate } from "@/shared/types";
import { useAuth } from "@/client/features/auth/hooks/useAuth";
import {
  useDeleteForm,
  useDuplicateForm,
  useFormsList,
  useQuickUpdateFormStatus,
  useSearchResponses,
} from "@/client/features/forms/hooks/useForms";
import { useExportFormDesign } from "@/client/features/forms/hooks/usePortable";
import { AppShell } from "@/client/components/app-shell";
import { CreateFormDialog } from "@/client/features/forms/components/create-form-dialog";
import { ImportFormDialog } from "@/client/features/forms/components/import-form-dialog";
import {
  QuickLaunchCard,
  WorkspacePulseCard,
} from "@/client/features/forms/components/workspace-activity-panel";
import {
  AnimatedBar,
  LiquidPill,
  LiquidTabs,
  MorphCopyButton,
  RollingCounter,
  SPRING_SNAPPY,
} from "@/client/components/motion/micro-primitives";
import { Button } from "@/client/components/ui/button";
import { Badge } from "@/client/components/ui/badge";
import { Card, CardContent } from "@/client/components/ui/card";
import { IconBadge } from "@/client/components/ui/icon-badge";
import { Input } from "@/client/components/ui/input";
import { Kbd } from "@/client/components/ui/kbd";
import { Skeleton } from "@/client/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/client/components/ui/dropdown-menu";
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
import { cn, formatRelativeDate } from "@/client/lib/utils";
import { GoogleSignInButton } from "@/client/features/auth/components/google-sign-in-button";

export const Route = createFileRoute("/dashboard")({
  component: DashboardPage,
});

type StatusFilter = "all" | "published" | "draft" | "closed";
type ViewMode = "cards" | "table";

const FORM_AVATAR_TONES = [
  "bg-[#f3ecff] text-[#6d28d9] dark:bg-violet-500/20 dark:text-violet-300",
  "bg-[#e0f2fe] text-[#0369a1] dark:bg-sky-500/20 dark:text-sky-300",
  "bg-[#dcfce7] text-[#15803d] dark:bg-emerald-500/20 dark:text-emerald-300",
  "bg-[#ffedd5] text-[#c2410c] dark:bg-orange-500/20 dark:text-orange-300",
  "bg-[#fce7f3] text-[#be185d] dark:bg-pink-500/20 dark:text-pink-300",
] as const;

function getFormAvatarTone(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return FORM_AVATAR_TONES[hash % FORM_AVATAR_TONES.length]!;
}

function DashboardPage() {
  const navigate = useNavigate();
  const { data: auth, isLoading: authLoading } = useAuth();
  const isAdmin = auth?.user?.role === "admin" || auth?.user?.role === "creator";
  const { data: formsData, isLoading: formsLoading } = useFormsList(isAdmin);
  const duplicateForm = useDuplicateForm();
  const deleteForm = useDeleteForm();
  const quickStatus = useQuickUpdateFormStatus();
  const exportDesign = useExportFormDesign();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [createTemplate, setCreateTemplate] =
    React.useState<StarterTemplate>("blank");
  const [search, setSearch] = React.useState("");
  const [responseSearch, setResponseSearch] = React.useState("");
  const [debouncedResponseSearch, setDebouncedResponseSearch] = React.useState("");
  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedResponseSearch(responseSearch.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [responseSearch]);
  const responseMatches = useSearchResponses(debouncedResponseSearch, isAdmin);
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");
  const [viewMode, setViewMode] = React.useState<ViewMode>("cards");
  const [deleteTarget, setDeleteTarget] = React.useState<FormSummary | null>(
    null
  );
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

  const openCreateWithTemplate = (template: StarterTemplate = "blank") => {
    setCreateTemplate(template);
    setCreateOpen(true);
  };

  const focusSearch = () => {
    searchInputRef.current?.focus();
    searchInputRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  };

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const allForms = formsData?.forms ?? [];

  // Show response counts for up to six forms.
  // This hook must stay above every early return below, otherwise React sees a
  // different hook order between the loading and the loaded render.
  const miniBarHeights = React.useMemo(() => {
    if (allForms.length === 0) return [];
    const recent = allForms.slice(0, 6);
    const maxVal = Math.max(1, ...recent.map((f) => f.submissionCount));
    return recent.map((f) => Math.round((f.submissionCount / maxVal) * 100));
  }, [allForms]);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-[1280px] space-y-6 p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-8 w-64 rounded-xl" />
            <Skeleton className="h-4 w-80 rounded-lg" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-52 rounded-xl" />
            <Skeleton className="h-9 w-28 rounded-xl" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-[144px] rounded-[22px]" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-[440px] rounded-[24px] lg:col-span-8" />
          <div className="flex flex-col gap-6 lg:col-span-4">
            <Skeleton className="h-[250px] rounded-[24px]" />
            <Skeleton className="h-[210px] rounded-[24px]" />
          </div>
        </div>
      </div>
    );
  }

  if (!auth?.user || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <Card className="studio-frame w-full max-w-md">
          <CardContent className="space-y-4 p-6 text-center">
            <IconBadge tone="violet" size="lg" className="mx-auto">
              <HugeiconsIcon icon={Shield01Icon} className="size-5" />
            </IconBadge>
            <div className="space-y-1.5">
              <h1 className="text-lg font-semibold">
                {auth?.user ? "Creator invitation required" : "Sign in to EdgeForm"}
              </h1>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {auth?.user
                  ? `Signed in as ${auth.user.email}, which does not have creator access.`
                  : "Sign in with an invited account to build and manage forms."}
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              {!auth?.user && auth?.googleOAuthConfigured && (
                <GoogleSignInButton redirectTo="/dashboard" />
              )}
              <Button
                variant="outline"
                render={<Link to="/" />}
                nativeButton={false}
              >
                Back to home
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const stats = formsData?.stats ?? {
    totalForms: 0,
    publishedForms: 0,
    draftForms: 0,
    totalSubmissions: 0,
  };
  const closedCount = allForms.filter((f) => f.status === "closed").length;

  const filteredForms = allForms.filter((form) => {
    if (statusFilter !== "all" && form.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      form.title.toLowerCase().includes(q) ||
      form.slug.toLowerCase().includes(q)
    );
  });

  const handleCopyShareLink = async (slug: string) => {
    const shareUrl = `${window.location.origin}/f/${slug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Form link copied to clipboard");
    } catch {
      toast.error("Could not copy link");
    }
  };

  const handleDuplicate = async (form: FormSummary) => {
    try {
      const { form: copy } = await duplicateForm.mutateAsync(form.id);
      toast.success(`Duplicated "${form.title}"`);
      await navigate({ to: "/builder/$formId", params: { formId: copy.id } });
    } catch {
      toast.error("Failed to duplicate form");
    }
  };

  const handleExportDesign = async (form: FormSummary) => {
    try {
      await exportDesign.mutateAsync(form);
    } catch {
      toast.error("Gagal mengekspor desain");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteForm.mutateAsync(deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.title}"`);
      setDeleteTarget(null);
    } catch {
      toast.error("Failed to delete form");
    }
  };

  const avgResponses =
    stats.totalForms > 0 ? stats.totalSubmissions / stats.totalForms : 0;
  const maxFormResponses = Math.max(
    1,
    ...allForms.map((f) => f.submissionCount)
  );
  const livePercent =
    stats.totalForms > 0
      ? Math.round((stats.publishedForms / stats.totalForms) * 100)
      : 0;
  const firstName =
    auth.user.name?.trim().split(/\s+/)[0] || auth.user.email.split("@")[0];

  const renderFormOverflowMenu = (form: FormSummary) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            className="rounded-lg"
            aria-label={`More actions for ${form.title}`}
          />
        }
      >
        <HugeiconsIcon
          icon={MoreVerticalIcon}
          className="size-4 text-muted-foreground"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => handleCopyShareLink(form.slug)}>
          <HugeiconsIcon icon={Link01Icon} className="size-4" />
          <span>Copy public link</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() =>
            window.open(`/f/${form.slug}`, "_blank", "noopener")
          }
        >
          <HugeiconsIcon icon={Globe02Icon} className="size-4" />
          <span>Open live form</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleDuplicate(form)}>
          <HugeiconsIcon icon={Copy01Icon} className="size-4" />
          <span>Duplicate</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleExportDesign(form)}>
          <HugeiconsIcon icon={Download01Icon} className="size-4" />
          <span>Ekspor desain</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={async () => {
            const nextStatus =
              form.status === "published" ? "closed" : "published";
            try {
              await quickStatus.mutateAsync({
                id: form.id,
                status: nextStatus,
              });
              toast.success(
                nextStatus === "published"
                  ? `Published "${form.title}"`
                  : `Closed "${form.title}"`
              );
            } catch {
              toast.error("Could not update form status");
            }
          }}
        >
          <HugeiconsIcon icon={Tick02Icon} className="size-4" />
          <span>
            {form.status === "published"
              ? "Close responses"
              : form.status === "closed"
                ? "Reopen form"
                : "Publish now"}
          </span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => setDeleteTarget(form)}
        >
          <HugeiconsIcon icon={Delete02Icon} className="size-4" />
          <span>Delete form</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <MotionConfig reducedMotion="user">
      <AppShell
        user={auth.user}
        title="My Forms"
        hidePageHeader
        forms={allForms}
        onCreateForm={() => openCreateWithTemplate("blank")}
        onFocusSearch={focusSearch}
        headerActions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-8 rounded-xl"
              onClick={() => setImportOpen(true)}
            >
              <HugeiconsIcon icon={FileImportIcon} className="size-4" />
              <span>Impor</span>
            </Button>
            <Button
              size="sm"
              className="studio-glossy-pill h-8 rounded-xl border-0"
              onClick={() => openCreateWithTemplate("blank")}
            >
              <HugeiconsIcon icon={Add01Icon} className="size-4" />
              <span>New</span>
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {auth.hosted && (
            <p className="rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
              Hosted beta · {stats.totalForms}/{PILOT.formsPerCreator} forms · {PILOT.responsesPerForm} responses
              and {PILOT.fileBytesPerForm / 1024 / 1024} MB of files per form
            </p>
          )}
          {/* 1. Luminous Greeting & Tactile Control Bar */}
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="truncate text-[26px] leading-tight font-medium tracking-[-0.025em] text-foreground sm:text-[30px]">
                  Welcome back, {firstName}
                </h1>
                <span className="studio-pill-lime hidden items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold sm:inline-flex">
                  <span className="size-1.5 rounded-full bg-[#4d7c0f] dark:bg-[#bef264]" />
                  <span>{stats.publishedForms} live</span>
                </span>
              </div>
              <p className="text-[14px] text-muted-foreground">
                Build interactive forms, keep entries verified, and read
                live response trends in one bright workspace.
              </p>
            </div>

            {/* Right: Inline Control Cluster */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <HugeiconsIcon
                  icon={Search01Icon}
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  ref={searchInputRef}
                  type="search"
                  placeholder="Search forms..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-9.5 rounded-xl border-border/80 bg-[var(--studio-tray)] pr-12 pl-9 text-xs shadow-none focus-visible:bg-[var(--studio-island)]"
                />
                <div className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 sm:flex">
                  <Kbd>⌘K</Kbd>
                </div>
              </div>

              <LiquidTabs<StatusFilter>
                layoutGroupId="dashboard-status-liquid-pill"
                value={statusFilter}
                onValueChange={setStatusFilter}
                className="h-9.5 rounded-xl border-0 bg-[var(--studio-tray-deep)]/85"
                options={[
                  { value: "all", label: "All", count: allForms.length },
                  {
                    value: "published",
                    label: "Live",
                    count: stats.publishedForms,
                    dotColor: "#84cc16",
                  },
                  {
                    value: "draft",
                    label: "Draft",
                    count: stats.draftForms,
                    dotColor: "#f59e0b",
                  },
                  {
                    value: "closed",
                    label: "Closed",
                    count: closedCount,
                    dotColor: "#f43f5e",
                  },
                ]}
              />

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                transition={SPRING_SNAPPY}
                onClick={() => openCreateWithTemplate("blank")}
                className="studio-glossy-pill inline-flex h-9.5 items-center gap-1.5 rounded-xl px-4 text-[13px] font-medium transition-[filter] hover-fine:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <HugeiconsIcon icon={Add01Icon} className="size-4" />
                <span>New Form</span>
              </motion.button>
            </div>
          </div>

          {/* 2. Tactile Nested-Tray 4-Card KPI Row */}
          <section
            aria-label="Key workspace metrics"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {/* KPI 1: Total Forms (Clickable filter -> All) */}
            <motion.div
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
              transition={SPRING_SNAPPY}
              className={cn(
                "studio-tray group relative flex flex-col justify-between p-2.5 transition-[box-shadow] duration-150",
                statusFilter === "all" && "ring-2 ring-primary/35"
              )}
            >
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                aria-pressed={statusFilter === "all"}
                aria-label="Show all forms"
                className="absolute inset-0 z-0 rounded-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <div className="pointer-events-none relative z-10 flex items-center justify-between px-1.5 pt-0.5 pb-2">
                <span className="text-[12.5px] font-medium text-muted-foreground">
                  Total forms
                </span>
                <span className="studio-pill-amber rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                  {stats.draftForms} draft
                </span>
              </div>

              <div className="studio-island pointer-events-none relative z-10 flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f3ecff] text-[#7c3aed] dark:bg-violet-500/18 dark:text-violet-400">
                    <HugeiconsIcon icon={File01Icon} className="size-5" />
                  </span>
                  <div>
                    <div className="text-[26px] leading-none font-semibold tracking-[-0.03em] text-foreground tabular-nums">
                      <RollingCounter value={stats.totalForms} />
                    </div>
                    <p className="mt-1 text-[11.5px] text-muted-foreground">
                      {closedCount} closed
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 text-xs font-semibold transition-colors",
                    statusFilter === "all"
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-primary"
                  )}
                >
                  <span>{statusFilter === "all" ? "All" : "View"}</span>
                  <HugeiconsIcon icon={ArrowRight01Icon} className="size-3.5" />
                </span>
              </div>
            </motion.div>

            {/* KPI 2: Published (Clickable filter -> Published) */}
            <motion.div
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
              transition={SPRING_SNAPPY}
              className={cn(
                "studio-tray group relative flex flex-col justify-between p-2.5 transition-[box-shadow] duration-150",
                statusFilter === "published" && "ring-2 ring-[#84cc16]/55"
              )}
            >
              <button
                type="button"
                onClick={() =>
                  setStatusFilter(
                    statusFilter === "published" ? "all" : "published"
                  )
                }
                aria-pressed={statusFilter === "published"}
                aria-label="Filter published forms"
                className="absolute inset-0 z-0 rounded-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <div className="pointer-events-none relative z-10 flex items-center justify-between px-1.5 pt-0.5 pb-2">
                <span className="text-[12.5px] font-medium text-muted-foreground">
                  Published live
                </span>
                <span className="studio-pill-lime rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                  {livePercent}% live
                </span>
              </div>

              <div className="studio-island pointer-events-none relative z-10 flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <span className="studio-pill-lime grid size-10 shrink-0 place-items-center rounded-xl">
                    <HugeiconsIcon icon={Tick02Icon} className="size-5" />
                  </span>
                  <div>
                    <div className="text-[26px] leading-none font-semibold tracking-[-0.03em] text-foreground tabular-nums">
                      <RollingCounter value={stats.publishedForms} />
                    </div>
                    <p className="mt-1 text-[11.5px] text-muted-foreground">
                      Accepting answers
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 text-xs font-semibold transition-colors",
                    statusFilter === "published"
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-primary"
                  )}
                >
                  <span>
                    {statusFilter === "published" ? "Active" : "Filter"}
                  </span>
                  <HugeiconsIcon icon={ArrowRight01Icon} className="size-3.5" />
                </span>
              </div>
            </motion.div>

            {/* KPI 3: Total Responses + Mini Capsule Sparkline */}
            <motion.div
              whileHover={{ y: -2 }}
              transition={SPRING_SNAPPY}
              className="studio-tray flex flex-col justify-between p-2.5"
            >
              <div className="flex items-center justify-between px-1.5 pt-0.5 pb-2">
                <span className="text-[12.5px] font-medium text-muted-foreground">
                  Total responses
                </span>
                <span className="rounded-md bg-[var(--studio-island)] px-2 py-0.5 text-[11px] font-semibold text-muted-foreground shadow-xs">
                  Zero caps
                </span>
              </div>

              <div className="studio-island flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e6f5fe] text-[#0284c7] dark:bg-sky-500/18 dark:text-sky-400">
                    <HugeiconsIcon icon={BarChartIcon} className="size-5" />
                  </span>
                  <div>
                    <div className="text-[26px] leading-none font-semibold tracking-[-0.03em] text-foreground tabular-nums">
                      <RollingCounter value={stats.totalSubmissions} />
                    </div>
                    <p className="mt-1 text-[11.5px] text-muted-foreground">
                      Saved in D1
                    </p>
                  </div>
                </div>

                {/* Mini Capsule Bar Sparkline */}
                <div
                  aria-hidden="true"
                  className="flex h-9 items-end gap-1"
                >
                  {miniBarHeights.map((pct, i) => (
                    <span
                      key={i}
                      className="flex h-full w-1.5 items-end overflow-hidden rounded-full bg-[var(--studio-tray-deep)]"
                    >
                      <span
                        className="w-full rounded-full"
                        style={{
                          height: `${pct}%`,
                          backgroundColor:
                            i === miniBarHeights.length - 1
                              ? "#7c3aed"
                              : i % 2 === 0
                                ? "#a855f7"
                                : "#84cc16",
                        }}
                      />
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>

            {/* KPI 4: Avg per Form */}
            <motion.div
              whileHover={{ y: -2 }}
              transition={SPRING_SNAPPY}
              className="studio-tray flex flex-col justify-between p-2.5"
            >
              <div className="flex items-center justify-between px-1.5 pt-0.5 pb-2">
                <span className="text-[12.5px] font-medium text-muted-foreground">
                  Avg per form
                </span>
                <span className="rounded-md bg-[var(--studio-island)] px-2 py-0.5 text-[11px] font-semibold text-muted-foreground shadow-xs">
                  Entries
                </span>
              </div>

              <div className="studio-island flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff0e5] text-[#ea580c] dark:bg-orange-500/18 dark:text-orange-400">
                    <HugeiconsIcon icon={Globe02Icon} className="size-5" />
                  </span>
                  <div>
                    <div className="text-[26px] leading-none font-semibold tracking-[-0.03em] text-foreground tabular-nums">
                      <RollingCounter value={avgResponses} decimals={1} />
                    </div>
                    <p className="mt-1 text-[11.5px] text-muted-foreground">
                      Across {stats.totalForms}{" "}
                      {stats.totalForms === 1 ? "form" : "forms"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openCreateWithTemplate("blank")}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-[var(--studio-tray)] px-2 py-1 text-xs font-semibold text-primary transition-colors hover-fine:bg-primary/10"
                >
                  <span>New</span>
                  <HugeiconsIcon icon={ArrowRight01Icon} className="size-3.5" />
                </button>
              </div>
            </motion.div>
          </section>

          {/* 3. Asymmetric 8-Col Forms Studio + 4-Col Telemetry Rail */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left 8 Cols: Forms Explorer (Outer Frame -> Soft Recessed Tray -> White Island Cards/Table) */}
            <div className="min-w-0 lg:col-span-8">
              <div className="studio-frame p-3.5 sm:p-4">
                {/* Explorer Header */}
                <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 px-1">
                  <div>
                    <h2 className="text-[15.5px] font-semibold tracking-tight text-foreground">
                      Your forms
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Showing {filteredForms.length} of {allForms.length} forms
                    </p>
                  </div>

                  {/* Cards / Table Segmented Switcher */}
                  <div
                    role="group"
                    aria-label="Form list view"
                    className="inline-flex items-center rounded-xl bg-[var(--studio-tray-deep)] p-1"
                  >
                    {(
                      [
                        { id: "cards", label: "Cards" },
                        { id: "table", label: "Table" },
                      ] as const
                    ).map((mode) => {
                      const active = viewMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setViewMode(mode.id)}
                          className={cn(
                            "relative rounded-lg px-3 py-1 text-xs font-medium transition-colors",
                            active
                              ? "text-foreground"
                              : "text-muted-foreground hover-fine:text-foreground"
                          )}
                        >
                          {active && (
                            <LiquidPill
                              layoutId="dashboard-view-mode"
                              className="rounded-lg"
                            />
                          )}
                          <span className="relative z-10">{mode.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Recessed Soft Tray Body */}
                <div className="studio-tray p-3 sm:p-3.5">
                  {formsLoading ? (
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <Skeleton className="h-44 rounded-2xl" />
                      <Skeleton className="h-44 rounded-2xl" />
                    </div>
                  ) : filteredForms.length === 0 ? (
                    <div className="studio-island flex flex-col items-center justify-center px-6 py-16 text-center">
                      <span className="mb-3 grid size-12 place-items-center rounded-2xl bg-[#f3ecff] text-[#7c3aed] dark:bg-violet-500/18 dark:text-violet-400">
                        <HugeiconsIcon icon={File01Icon} className="size-6" />
                      </span>
                      <h3 className="text-base font-semibold text-foreground">
                        {allForms.length === 0
                          ? "Create your first interactive form"
                          : "No forms match your filter"}
                      </h3>
                      <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                        {allForms.length === 0
                          ? "Start from Event RSVP or Product Feedback, or build a custom form from scratch."
                          : "Try clearing your search query or switching the status filter."}
                      </p>
                      {allForms.length === 0 && (
                        <button
                          type="button"
                          onClick={() => openCreateWithTemplate("blank")}
                          className="studio-glossy-pill vs-pressable mt-5 inline-flex h-9.5 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
                        >
                          <HugeiconsIcon icon={Add01Icon} className="size-4" />
                          <span>Create form</span>
                        </button>
                      )}
                    </div>
                  ) : viewMode === "cards" ? (
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      {filteredForms.map((form) => {
                        const shareUrl =
                          typeof window !== "undefined"
                            ? `${window.location.origin}/f/${form.slug}`
                            : `/f/${form.slug}`;
                        const responsePct =
                          stats.totalSubmissions > 0
                            ? Math.max(
                                8,
                                Math.round(
                                  (form.submissionCount / maxFormResponses) *
                                    100
                                )
                              )
                            : 0;

                        return (
                          <motion.article
                            key={form.id}
                            layout="position"
                            whileHover={{ y: -2 }}
                            transition={SPRING_SNAPPY}
                            className="studio-island flex flex-col justify-between p-4 transition-[box-shadow] duration-150 hover-fine:shadow-md"
                          >
                            <div className="space-y-3.5">
                              {/* Top Status Row */}
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge
                                    variant={
                                      form.status === "published"
                                        ? "success"
                                        : form.status === "closed"
                                          ? "destructive"
                                          : "warning"
                                    }
                                    className="gap-1.5 rounded-lg px-2 py-0.5 capitalize"
                                  >
                                    {form.status === "published" && (
                                      <span className="relative flex size-1.5">
                                        <span className="absolute inline-flex size-full rounded-full bg-[#65a30d] opacity-75 motion-safe:animate-ping dark:bg-[#bef264]" />
                                        <span className="relative inline-flex size-1.5 rounded-full bg-[#4d7c0f] dark:bg-[#bef264]" />
                                      </span>
                                    )}
                                    <span>{form.status}</span>
                                  </Badge>

                                  {form.requireGoogleLogin && (
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#f3ecff] px-2 py-0.5 text-[11px] font-semibold text-[#7c3aed] dark:bg-violet-500/18 dark:text-violet-300">
                                      <HugeiconsIcon
                                        icon={Shield01Icon}
                                        className="size-3"
                                      />
                                      Verified
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1">
                                  <MorphCopyButton
                                    iconOnly
                                    text={shareUrl}
                                    ariaLabel={`Copy public link for ${form.title}`}
                                    copiedLabel="Link copied"
                                    onCopied={() =>
                                      toast.success(
                                        "Form link copied to clipboard"
                                      )
                                    }
                                  />
                                  {renderFormOverflowMenu(form)}
                                </div>
                              </div>

                              {/* Form Identity */}
                              <div className="flex items-center gap-3">
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "grid size-9 shrink-0 place-items-center rounded-xl text-xs font-semibold",
                                    getFormAvatarTone(form.id)
                                  )}
                                >
                                  {(form.title || "F")
                                    .slice(0, 2)
                                    .toUpperCase()}
                                </span>
                                <div className="min-w-0">
                                  <Link
                                    to="/builder/$formId"
                                    params={{ formId: form.id }}
                                    className="line-clamp-1 text-[14.5px] font-semibold tracking-tight text-foreground transition-colors hover-fine:text-primary"
                                  >
                                    {form.title}
                                  </Link>
                                  <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                                    /f/{form.slug}
                                  </p>
                                </div>
                              </div>

                              {/* Response Progress Capsule */}
                              <div className="space-y-1.5">
                                <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
                                  <span>
                                    <strong className="font-semibold text-foreground">
                                      {form.submissionCount}
                                    </strong>{" "}
                                    {form.submissionCount === 1
                                      ? "response"
                                      : "responses"}
                                  </span>
                                  <span>{form.fieldCount} questions</span>
                                  <span className="ml-auto rounded-md bg-[var(--studio-tray)] px-1.5 py-0.5 text-[11px] font-medium capitalize">
                                    {form.layoutMode}
                                  </span>
                                </div>
                                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--studio-tray-deep)]">
                                  <AnimatedBar
                                    pct={responsePct}
                                    className={
                                      form.status === "published"
                                        ? "bg-[#84cc16]"
                                        : "bg-primary"
                                    }
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Bottom Action Strip */}
                            <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
                              <span className="text-[11.5px] text-muted-foreground">
                                {formatRelativeDate(form.updatedAt)}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7.5 rounded-lg border-border/80 bg-[var(--studio-tray)] px-2.5 text-xs font-medium hover-fine:bg-[var(--studio-tray-deep)]"
                                  render={
                                    <Link
                                      to="/forms/$formId/responses"
                                      params={{ formId: form.id }}
                                    />
                                  }
                                  nativeButton={false}
                                >
                                  <HugeiconsIcon
                                    icon={BarChartIcon}
                                    className="size-3.5"
                                  />
                                  <span>Results</span>
                                </Button>
                                <Button
                                  size="sm"
                                  className="studio-glossy-pill h-7.5 rounded-lg border-0 px-3 text-xs font-medium"
                                  render={
                                    <Link
                                      to="/builder/$formId"
                                      params={{ formId: form.id }}
                                    />
                                  }
                                  nativeButton={false}
                                >
                                  <HugeiconsIcon
                                    icon={Edit02Icon}
                                    className="size-3.5"
                                  />
                                  <span>Edit</span>
                                </Button>
                              </div>
                            </div>
                          </motion.article>
                        );
                      })}
                    </div>
                  ) : (
                    /* Tactile Pure-White Table Island (BoardUI data table style) */
                    <div className="studio-island overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[580px] border-collapse text-left text-[13px]">
                          <thead>
                            <tr className="border-b border-border/70 bg-[var(--studio-tray)]/60 text-xs font-medium text-muted-foreground">
                              <th className="px-4 py-3 font-medium">Form</th>
                              <th className="px-3 py-3 font-medium">Status</th>
                              <th className="px-3 py-3 text-right font-medium">
                                Responses
                              </th>
                              <th className="px-3 py-3 text-right font-medium">
                                Updated
                              </th>
                              <th className="px-4 py-3 text-right font-medium">
                                Actions
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/60">
                            {filteredForms.map((form) => {
                              const shareUrl =
                                typeof window !== "undefined"
                                  ? `${window.location.origin}/f/${form.slug}`
                                  : `/f/${form.slug}`;
                              return (
                                <tr
                                  key={form.id}
                                  className="transition-colors hover-fine:bg-[var(--studio-tray)]/50"
                                >
                                  <td className="px-4 py-3">
                                    <div className="flex items-center gap-3">
                                      <span
                                        aria-hidden="true"
                                        className={cn(
                                          "grid size-8 shrink-0 place-items-center rounded-xl text-[11px] font-semibold",
                                          getFormAvatarTone(form.id)
                                        )}
                                      >
                                        {(form.title || "F")
                                          .slice(0, 2)
                                          .toUpperCase()}
                                      </span>
                                      <div className="min-w-0">
                                        <Link
                                          to="/builder/$formId"
                                          params={{ formId: form.id }}
                                          className="block truncate font-semibold text-foreground hover-fine:text-primary"
                                        >
                                          {form.title}
                                        </Link>
                                        <div className="truncate font-mono text-[11px] text-muted-foreground">
                                          /f/{form.slug}
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-3 py-3">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <Badge
                                        variant={
                                          form.status === "published"
                                            ? "success"
                                            : form.status === "closed"
                                              ? "destructive"
                                              : "warning"
                                        }
                                        className="rounded-lg px-2 py-0.5 capitalize"
                                      >
                                        {form.status}
                                      </Badge>
                                      {form.requireGoogleLogin && (
                                        <span className="rounded-md bg-[#f3ecff] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#7c3aed] dark:bg-violet-500/18 dark:text-violet-300">
                                          Verified
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-3 py-3 text-right font-semibold text-foreground tabular-nums">
                                    {form.submissionCount}
                                  </td>
                                  <td className="px-3 py-3 text-right text-xs text-muted-foreground">
                                    {formatRelativeDate(form.updatedAt)}
                                  </td>
                                  <td className="px-4 py-3">
                                    <div className="flex items-center justify-end gap-1.5">
                                      <MorphCopyButton
                                        iconOnly
                                        text={shareUrl}
                                        ariaLabel={`Copy link for ${form.title}`}
                                        onCopied={() =>
                                          toast.success(
                                            "Form link copied to clipboard"
                                          )
                                        }
                                      />
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-7.5 rounded-lg px-2.5 text-xs"
                                        render={
                                          <Link
                                            to="/forms/$formId/responses"
                                            params={{ formId: form.id }}
                                          />
                                        }
                                        nativeButton={false}
                                      >
                                        Results
                                      </Button>
                                      <Button
                                        size="sm"
                                        className="studio-glossy-pill h-7.5 rounded-lg border-0 px-2.5 text-xs"
                                        render={
                                          <Link
                                            to="/builder/$formId"
                                            params={{ formId: form.id }}
                                          />
                                        }
                                        nativeButton={false}
                                      >
                                        Edit
                                      </Button>
                                      {renderFormOverflowMenu(form)}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right 4 Cols: Stacked Workspace Pulse & Quick Launch Rail */}
            <div className="flex flex-col gap-6 lg:col-span-4">
              <WorkspacePulseCard forms={allForms} dailySubmissions={formsData?.dailySubmissions ?? []} />
              <div className="studio-frame p-4">
                <label htmlFor="search-responses" className="text-sm font-semibold">Search responses across forms</label>
                <Input id="search-responses" className="mt-2" type="search" maxLength={200} value={responseSearch} onChange={(event) => setResponseSearch(event.target.value)} placeholder="Name, email, or answer" />
                {responseSearch.trim().length > 0 && responseSearch.trim().length < 2 && <p className="mt-2 text-xs text-muted-foreground">Enter at least 2 characters.</p>}
                {responseSearch.trim().length >= 2 && responseMatches.isFetching && <p className="mt-2 text-xs text-muted-foreground" role="status">Searching…</p>}
                {responseSearch.trim().length >= 2 && responseMatches.isError && <p className="mt-2 text-xs text-destructive" role="alert">Search failed. Try again.</p>}
                {responseSearch.trim() === debouncedResponseSearch && responseSearch.trim().length >= 2 && !responseMatches.isFetching && responseMatches.data && (
                  <div className="mt-2"><p className="text-xs text-muted-foreground">{responseMatches.data.matches.length === 25 ? "Showing up to 25 results" : `${responseMatches.data.matches.length} results`}</p>
                    <ul className="mt-1 space-y-1">{responseMatches.data.matches.map((match) => <li key={match.id}><Link to="/forms/$formId/responses" hash={`responses/${encodeURIComponent(debouncedResponseSearch)}`} params={{ formId: match.formId }} className="block rounded-md p-2 text-sm hover:bg-muted focus-visible:outline focus-visible:outline-2"><span className="block truncate font-medium">{match.title}</span><span className="text-xs text-muted-foreground">{match.respondentName || match.respondentEmail || "Anonymous"} · {formatRelativeDate(match.submittedAt)}</span></Link></li>)}</ul>
                  </div>
                )}
              </div>
              {auth.user.role === "admin" && (formsData?.failedDeliveries ?? []).length > 0 && (
                <div className="studio-frame p-4">
                  <h2 className="text-sm font-semibold">Delivery failures</h2>
                  <p className="mt-1 text-xs text-muted-foreground">Responses were saved, but an integration could not deliver them. Open the form and select Funnel to review delivery logs.</p>
                  <ul className="mt-2 space-y-2">
                    {formsData?.failedDeliveries.map((item) => (
                      <li key={item.formId}>
                        <Link to="/forms/$formId/responses" hash="funnel" params={{ formId: item.formId }} className="block rounded-md p-2 text-sm hover:bg-muted focus-visible:outline focus-visible:outline-2">
                          {item.title} · {item.count} failed
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="studio-frame p-4">
                <h2 className="text-sm font-semibold">Recent responses</h2>
                {(formsData?.recentSubmissions ?? []).length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">Responses will appear here when someone submits a form.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {formsData?.recentSubmissions.map((response) => (
                      <li key={response.id}>
                        <Link to="/forms/$formId/responses" hash="responses" params={{ formId: response.formId }} className="block rounded-md p-2 text-sm hover:bg-muted focus-visible:outline focus-visible:outline-2">
                          <span className="block truncate font-medium">{response.title}</span>
                          <span className="text-xs text-muted-foreground">{formatRelativeDate(response.submittedAt)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <QuickLaunchCard onQuickCreate={openCreateWithTemplate} />
            </div>
          </div>
        </div>

        <CreateFormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          initialTemplate={createTemplate}
        />

        <ImportFormDialog open={importOpen} onOpenChange={setImportOpen} />

        <AlertDialog
          open={Boolean(deleteTarget)}
          onOpenChange={(o) => !o && setDeleteTarget(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                Delete &ldquo;{deleteTarget?.title}&rdquo;?
              </AlertDialogTitle>
              <AlertDialogDescription>
                This permanently removes the form, all questions, and all{" "}
                {deleteTarget?.submissionCount ?? 0} collected responses. This
                action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                disabled={deleteForm.isPending}
                onClick={handleDelete}
              >
                {deleteForm.isPending ? "Deleting..." : "Delete permanently"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </AppShell>
    </MotionConfig>
  );
}
