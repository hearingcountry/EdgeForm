import * as React from "react";
import { useNavigate } from "@tanstack/react-router";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Calendar03Icon,
  Comment01Icon,
  File01Icon,
  Shield01Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import type { StarterTemplate } from "@/shared/types";
import { cn } from "@/client/lib/utils";
import { ApiClientError } from "@/client/lib/api";
import { useCreateForm } from "../hooks/useForms";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/client/components/ui/dialog";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";
import { Badge } from "@/client/components/ui/badge";

interface CreateFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTemplate?: StarterTemplate;
}

const TEMPLATES: Array<{
  id: StarterTemplate;
  title: string;
  subtitle: string;
  badge?: string;
  defaultName: string;
  icon: typeof File01Icon;
}> = [
  {
    id: "blank",
    title: "Blank Form",
    subtitle: "Start clean with a single question",
    defaultName: "Untitled Form",
    icon: File01Icon,
  },
  {
    id: "event_registration",
    title: "Event Registration",
    subtitle: "RSVP flow with 1 Google account = 1 seat",
    badge: "Google OAuth",
    defaultName: "Community Meetup RSVP",
    icon: Calendar03Icon,
  },
  {
    id: "customer_feedback",
    title: "Product Feedback",
    subtitle: "Rating scale, frequency dropdown & comment",
    defaultName: "Product Experience Survey",
    icon: Comment01Icon,
  },
];

export function CreateFormDialog({
  open,
  onOpenChange,
  initialTemplate = "blank",
}: CreateFormDialogProps) {
  const navigate = useNavigate();
  const createForm = useCreateForm();
  const [template, setTemplate] = React.useState<StarterTemplate>(initialTemplate);
  const [title, setTitle] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setTemplate(initialTemplate);
      setTitle("");
      setSlug("");
      setError(null);
    }
  }, [open, initialTemplate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = TEMPLATES.find((t) => t.id === template)!;
    const finalTitle = title.trim() || chosen.defaultName;
    setError(null);

    try {
      const { form } = await createForm.mutateAsync({
        title: finalTitle,
        template,
        ...(slug.trim() ? { slug: slug.trim().toLowerCase() } : {}),
      });
      toast.success("Form created");
      onOpenChange(false);
      await navigate({ to: "/builder/$formId", params: { formId: form.id } });
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : "Could not create form";
      setError(msg);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <form onSubmit={handleSubmit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>Create a new form</DialogTitle>
            <DialogDescription>
              Choose a starter template or begin from scratch. You can customize
              every field, theme, and access rule next.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2.5 sm:grid-cols-3">
            {TEMPLATES.map((item) => {
              const selected = template === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTemplate(item.id);
                    if (!title.trim()) {
                      setTitle(item.id === "blank" ? "" : item.defaultName);
                    }
                  }}
                  className={cn(
                    "flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-[border-color,background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.98]",
                    selected
                      ? "border-foreground bg-accent/60 shadow-xs"
                      : "border-border bg-card hover:border-foreground/30"
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex size-8 items-center justify-center rounded-lg border border-border bg-background">
                      <HugeiconsIcon icon={item.icon} className="size-4" />
                    </div>
                    {item.badge && (
                      <Badge variant="success" className="gap-1 text-[10px]">
                        <HugeiconsIcon icon={Shield01Icon} className="size-2.5" />
                        OAuth
                      </Badge>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                      {item.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="create-form-title">Form title</Label>
              <Input
                id="create-form-title"
                autoFocus
                placeholder={
                  TEMPLATES.find((t) => t.id === template)?.defaultName
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-form-slug">
                Custom URL slug{" "}
                <span className="font-normal text-muted-foreground">
                  (optional — auto-generated if empty)
                </span>
              </Label>
              <div className="flex items-center rounded-lg border border-input bg-muted/30 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/40">
                <span className="px-3 font-mono text-xs text-muted-foreground select-none">
                  /f/
                </span>
                <input
                  id="create-form-slug"
                  type="text"
                  placeholder="product-survey"
                  value={slug}
                  onChange={(e) =>
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]/g, "-")
                        .replace(/--+/g, "-")
                    )
                  }
                  className="h-9 w-full bg-transparent pr-3 font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground"
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {error}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={createForm.isPending}>
              {createForm.isPending ? "Creating..." : "Create form"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
