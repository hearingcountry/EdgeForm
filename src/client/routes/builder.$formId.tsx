import { useAuth } from "@/client/features/auth/hooks/useAuth";
import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  ArrowTurnBackwardIcon,
  ArrowTurnForwardIcon,
  BarChartIcon,
  Copy01Icon,
  EyeIcon,
  Globe02Icon,
  Link01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import type { FormStatus } from "@/shared/types";
import { ApiClientError } from "@/client/lib/api";
import {
  useFormDetail,
  useUpdateForm,
} from "@/client/features/forms/hooks/useForms";
import { useBuilderStore } from "@/client/features/builder/store/useBuilderStore";
import { BuilderSidebar } from "@/client/features/builder/components/builder-sidebar";
import { BuilderCanvas } from "@/client/features/builder/components/builder-canvas";
import { BuilderInspector } from "@/client/features/builder/components/builder-inspector";
import { Button } from "@/client/components/ui/button";
import { Badge } from "@/client/components/ui/badge";
import { Skeleton } from "@/client/components/ui/skeleton";
import type { AiGeneratedForm } from "@/shared/schemas/ai.schema";
import { AiGenerateFormDialog } from "@/client/features/ai/components/ai-generate-form-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/client/components/ui/dialog";
import { Input } from "@/client/components/ui/input";
import { ThemeToggle } from "@/client/components/theme-toggle";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/client/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/client/components/ui/tooltip";

export const Route = createFileRoute("/builder/$formId")({
  component: BuilderPage,
});

function BuilderPage() {
  const { formId } = Route.useParams();
  const { data: auth } = useAuth();
  const { data, isLoading, error } = useFormDetail(formId);
  const { mutateAsync: updateForm } = useUpdateForm(formId);
  const saving = React.useRef(false);
  const queued = React.useRef(false);

  const form = useBuilderStore((s) => s.form);
  const previewMode = useBuilderStore((s) => s.previewMode);
  const metaDirty = useBuilderStore((s) => s.metaDirty);
  const fieldsDirty = useBuilderStore((s) => s.fieldsDirty);
  const canUndo = useBuilderStore((s) => s.past.length > 0);
  const canRedo = useBuilderStore((s) => s.future.length > 0);
  const undo = useBuilderStore((s) => s.undo);
  const redo = useBuilderStore((s) => s.redo);
  const hydrate = useBuilderStore((s) => s.hydrate);
  const updateMeta = useBuilderStore((s) => s.updateMeta);
  const replaceFieldsDraft = useBuilderStore((s) => s.replaceFields);
  const setPreviewMode = useBuilderStore((s) => s.setPreviewMode);
  const markSaved = useBuilderStore((s) => s.markSaved);
  const reset = useBuilderStore((s) => s.reset);

  const [mobilePane, setMobilePane] = React.useState<
    "outline" | "canvas" | "inspector"
  >("canvas");
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    const state = useBuilderStore.getState();
    if (data?.form && data.form.id === formId &&
        (state.form?.id !== formId || (!state.fieldsDirty && !state.metaDirty && !saving.current))) {
      hydrate(data.form);
    }
  }, [data?.form, formId, hydrate]);

  React.useEffect(() => {
    return () => reset();
  }, [reset]);

  const isDirty = metaDirty || fieldsDirty;

  const saveChanges = React.useCallback(
    async (opts?: { silent?: boolean }) => {
      if (saving.current) {
        queued.current = true;
        return;
      }
      saving.current = true;
      setIsSaving(true);
      try {
        do {
          queued.current = false;
          const { form: snapshot, metaDirty, fieldsDirty } = useBuilderStore.getState();
          if (!snapshot || snapshot.id !== formId || (!metaDirty && !fieldsDirty)) return;
          const { form: saved } = await updateForm({
            expectedUpdatedAt: snapshot.updatedAt,
            title: snapshot.title.trim() || "Untitled Form",
            description: snapshot.description,
            slug: snapshot.slug,
            layoutMode: snapshot.layoutMode,
            theme: snapshot.theme,
            settings: snapshot.settings,
            requireGoogleLogin: snapshot.requireGoogleLogin,
            status: snapshot.status,
            closesAt: snapshot.closesAt,
            fields: fieldsDirty ? snapshot.fields.map((field) => ({
              ...field, label: field.label.trim() || "Untitled question",
            })) : undefined,
          });
          markSaved(saved, snapshot);
        } while (queued.current);
        if (!opts?.silent) {
          toast.success("Changes saved");
        }
      } catch (err) {
        toast.error(
          err instanceof ApiClientError
            ? err.message
            : "Could not save form changes"
        );
      } finally {
        saving.current = false;
        setIsSaving(false);
      }
    },
    [formId, markSaved, updateForm]
  );

  // Auto-save debounced ONLY while form is in Draft mode so live Published forms require intentional Save/Publish!
  React.useEffect(() => {
    if (!form || !isDirty || form.status !== "draft") return;
    const timer = window.setTimeout(() => {
      void saveChanges({ silent: true });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [form, isDirty, saveChanges]);

  // ⌘S / Ctrl+S save & ⌘Z / ⌘⇧Z undo/redo shortcuts
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key === "s") {
        e.preventDefault();
        void saveChanges();
        return;
      }
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if (inInput) return;
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [redo, saveChanges, undo]);

  // Warn before closing tab with unsaved changes
  React.useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const handleStatusChange = async (nextStatus: FormStatus) => {
    updateMeta({ status: nextStatus });
    // Immediately persist status transitions
    window.setTimeout(() => {
      void saveChanges();
    }, 0);
  };

  /**
   * Applies an AI-generated draft to the current form. The draft is only staged
   * in the builder store so the owner can review and edit before saving.
   */
  const handleApplyAiDraft = React.useCallback(
    (draft: AiGeneratedForm) => {
      updateMeta({
        title: draft.title.trim() || form?.title || "Untitled Form",
        description: draft.description,
      });
      replaceFieldsDraft(
        draft.fields.map((field, index) => ({
          id: crypto.randomUUID(),
          position: index,
          type: field.type,
          label: field.label,
          description: field.description,
          placeholder: field.placeholder,
          options: field.options,
          validation: { format: "none" },
          logic: { action: "show", conditions: [] },
          pipeFrom: null,
          isRequired: field.isRequired,
        }))
      );
    },
    [form?.title, replaceFieldsDraft, updateMeta]
  );

  if (isLoading || (!form && !error)) {
    return (
      <div className="flex h-screen flex-col">
        <div className="flex h-14 items-center justify-between border-b border-border px-4">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-8 w-56" />
        </div>
        <div className="flex flex-1">
          <Skeleton className="hidden w-72 lg:block" />
          <div className="flex-1 p-8">
            <Skeleton className="mx-auto h-96 max-w-2xl rounded-2xl" />
          </div>
          <Skeleton className="hidden w-80 lg:block" />
        </div>
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-base font-semibold">Form not found or access denied</p>
        <Button render={<Link to="/dashboard" />} nativeButton={false}>
          Return to Dashboard
        </Button>
      </div>
    );
  }

  const publicUrl = `${window.location.origin}/f/${form.slug}`;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      {/* Studio Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            render={<Link to="/dashboard" />}
            nativeButton={false}
            aria-label="Back to dashboard"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" />
          </Button>
          <input
            type="text"
            value={form.title}
            onChange={(e) => updateMeta({ title: e.target.value })}
            aria-label="Form title"
            className="w-36 truncate rounded-md bg-transparent px-2 py-1 font-[var(--font-display)] text-sm font-semibold outline-none hover:bg-muted/60 focus:bg-muted sm:w-56"
          />
          <Badge
            variant={isDirty ? "warning" : "secondary"}
            className="hidden text-[10px] md:inline-flex"
          >
            {isSaving
              ? "Saving..."
              : isDirty
                ? form.status === "published"
                  ? "Unpublished edits"
                  : "Unsaved"
                : "Saved"}
          </Badge>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden items-center gap-0.5 sm:flex">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    disabled={!canUndo}
                    onClick={undo}
                    aria-label="Undo"
                  />
                }
              >
                <HugeiconsIcon icon={ArrowTurnBackwardIcon} className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent>Undo (⌘Z)</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    disabled={!canRedo}
                    onClick={redo}
                    aria-label="Redo"
                  />
                }
              >
                <HugeiconsIcon icon={ArrowTurnForwardIcon} className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent>Redo (⌘⇧Z)</TooltipContent>
            </Tooltip>
          </div>

          <Select
            value={form.status}
            onValueChange={(val) =>
              val && void handleStatusChange(val as FormStatus)
            }
          >
            <SelectTrigger size="sm" className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant={previewMode ? "secondary" : "outline"}
            size="sm"
            onClick={() => setPreviewMode(!previewMode)}
          >
            <HugeiconsIcon icon={EyeIcon} className="size-3.5" />
            <span className="hidden sm:inline">
              {previewMode ? "Back to edit" : "Preview"}
            </span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            render={
              <Link
                to="/forms/$formId/responses"
                params={{ formId: form.id }}
              />
            }
            nativeButton={false}
            className="hidden md:inline-flex"
          >
            <HugeiconsIcon icon={BarChartIcon} className="size-3.5" />
            <span>Responses ({form.submissionCount})</span>
          </Button>

          <Dialog>
            <DialogTrigger render={<Button variant="outline" size="sm" />}>
              <HugeiconsIcon icon={Link01Icon} className="size-3.5" />
              <span className="hidden sm:inline">Share</span>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Share your form</DialogTitle>
                <DialogDescription>
                  {form.status === "published"
                    ? "Your form is live and accepting responses at the link below."
                    : "Your form is currently in draft mode. Publish it before sharing with respondents."}
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    form.status === "published"
                      ? "success"
                      : form.status === "closed"
                        ? "destructive"
                        : "secondary"
                  }
                  className="capitalize"
                >
                  {form.status}
                </Badge>
                <Badge variant="outline">
                  {form.requireGoogleLogin
                    ? "Google sign-in, one entry each"
                    : `Public (${form.settings.publicLimitMode})`}
                </Badge>
                <Badge variant="outline" className="capitalize">
                  {form.layoutMode}
                </Badge>
              </div>
              <Tabs defaultValue="link" className="w-full">
                <TabsList className="w-full">
                  <TabsTrigger value="link">Direct Link</TabsTrigger>
                  <TabsTrigger value="embed">Embed Code</TabsTrigger>
                </TabsList>
                <TabsContent value="link" className="space-y-3 pt-1">
                  <div className="flex items-center gap-2">
                    <Input readOnly value={publicUrl} className="font-mono text-xs" />
                    <Button
                      size="sm"
                      onClick={async () => {
                        await navigator.clipboard.writeText(publicUrl);
                        toast.success("Link copied");
                      }}
                    >
                      <HugeiconsIcon icon={Copy01Icon} className="size-3.5" />
                      <span>Copy</span>
                    </Button>
                  </div>
                </TabsContent>
                <TabsContent value="embed" className="space-y-3 pt-1">
                  <p className="text-xs text-muted-foreground">
                    Paste this responsive iframe snippet into any website, docs
                    page, or Notion embed.
                  </p>
                  <pre className="overflow-x-auto rounded-lg border border-border bg-muted/50 p-3 font-mono text-[11px] leading-relaxed text-foreground">
                    {`<iframe\n  src="${publicUrl}"\n  title="${form.title.replace(/"/g, "&quot;")}"\n  style="width:100%;min-height:640px;border:0;border-radius:12px;"\n  loading="lazy"\n></iframe>`}
                  </pre>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const snippet = `<iframe src="${publicUrl}" title="${form.title.replace(/"/g, "&quot;")}" style="width:100%;min-height:640px;border:0;border-radius:12px;" loading="lazy"></iframe>`;
                      await navigator.clipboard.writeText(snippet);
                      toast.success("Embed snippet copied");
                    }}
                  >
                    <HugeiconsIcon icon={Copy01Icon} className="size-3.5" />
                    <span>Copy embed snippet</span>
                  </Button>
                </TabsContent>
              </Tabs>
              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(publicUrl, "_blank", "noopener")}
                >
                  <HugeiconsIcon icon={Globe02Icon} className="size-3.5" />
                  <span>Open in new tab</span>
                </Button>
                {form.status !== "published" && (
                  <Button
                    size="sm"
                    onClick={() => void handleStatusChange("published")}
                  >
                    Publish now
                  </Button>
                )}
              </div>
            </DialogContent>
          </Dialog>

          {auth?.user?.role === "admin" && <AiGenerateFormDialog
            formId={form.id}
            onApply={handleApplyAiDraft}
          />}

          <Button
            size="sm"
            disabled={!isDirty || isSaving}
            onClick={() => void saveChanges()}
          >
            <HugeiconsIcon icon={Tick02Icon} className="size-3.5" />
            <span>{isSaving ? "Saving" : "Save"}</span>
          </Button>

          <ThemeToggle />
        </div>
      </header>

      {/* Mobile Pane Switcher */}
      <div className="border-b border-border px-3 py-2 lg:hidden">
        <Tabs
          value={mobilePane}
          onValueChange={(v) =>
            setMobilePane(v as "outline" | "canvas" | "inspector")
          }
        >
          <TabsList className="w-full">
            <TabsTrigger value="outline">Questions</TabsTrigger>
            <TabsTrigger value="canvas">Editor</TabsTrigger>
            <TabsTrigger value="inspector">Customize</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* 3-Pane Studio Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div
          className={
            mobilePane === "outline" ? "flex w-full lg:w-auto" : "hidden lg:flex"
          }
        >
          <BuilderSidebar />
        </div>
        <div
          className={
            mobilePane === "canvas" ? "flex min-w-0 flex-1" : "hidden lg:flex lg:min-w-0 lg:flex-1"
          }
        >
          <BuilderCanvas />
        </div>
        <div
          className={
            mobilePane === "inspector"
              ? "flex w-full lg:w-auto"
              : "hidden lg:flex"
          }
        >
          <BuilderInspector />
        </div>
      </div>
    </div>
  );
}
