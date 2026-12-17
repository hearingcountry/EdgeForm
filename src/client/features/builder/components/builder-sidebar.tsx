import * as React from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowDown01Icon,
  ArrowUp01Icon,
  CheckmarkCircle02Icon,
  Copy01Icon,
  Delete02Icon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import { cn } from "@/client/lib/utils";
import { useBuilderStore } from "../store/useBuilderStore";
import { FIELD_TYPE_LIST, FIELD_TYPE_MAP } from "./field-type-meta";
import { Button } from "@/client/components/ui/button";
import { Badge } from "@/client/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/client/components/ui/popover";
import { Separator } from "@/client/components/ui/separator";

export function BuilderSidebar() {
  const form = useBuilderStore((s) => s.form);
  const selectedNode = useBuilderStore((s) => s.selectedNode);
  const selectNode = useBuilderStore((s) => s.selectNode);
  const addField = useBuilderStore((s) => s.addField);
  const moveField = useBuilderStore((s) => s.moveField);
  const reorderFields = useBuilderStore((s) => s.reorderFields);
  const duplicateField = useBuilderStore((s) => s.duplicateField);
  const removeField = useBuilderStore((s) => s.removeField);
  const restoreField = useBuilderStore((s) => s.restoreField);
  const [addOpen, setAddOpen] = React.useState(false);
  const [dragIndex, setDragIndex] = React.useState<number | null>(null);
  const [dropIndex, setDropIndex] = React.useState<number | null>(null);

  if (!form) return null;

  const textTypes = FIELD_TYPE_LIST.filter((d) =>
    ["short_text", "long_text", "number", "date"].includes(d.type)
  );
  const choiceTypes = FIELD_TYPE_LIST.filter((d) =>
    ["single_choice", "multiple_choice", "dropdown", "rating"].includes(d.type)
  );

  const handleDeleteField = (fieldId: string) => {
    const removed = removeField(fieldId);
    if (!removed) return;
    toast(`Deleted "${removed.field.label || "Untitled question"}"`, {
      action: {
        label: "Undo",
        onClick: () => restoreField(removed.field, removed.index),
      },
    });
  };

  return (
    <aside className="flex h-full w-full flex-col border-r border-border bg-sidebar/60 lg:w-72 lg:shrink-0">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Flow Outline
        </span>
        <Popover open={addOpen} onOpenChange={setAddOpen}>
          <PopoverTrigger
            render={<Button size="sm" variant="default" className="h-7 px-2.5 text-xs" />}
          >
            <HugeiconsIcon icon={Add01Icon} className="size-3.5" />
            <span>Add</span>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 space-y-2.5 p-2.5">
            {[
              { title: "Text & Data", items: textTypes },
              { title: "Choices & Scale", items: choiceTypes },
            ].map((group) => (
              <div key={group.title} className="space-y-1">
                <p className="px-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {group.title}
                </p>
                <div className="grid grid-cols-2 gap-1">
                  {group.items.map((def) => (
                    <button
                      key={def.type}
                      type="button"
                      onClick={() => {
                        addField(def.type);
                        setAddOpen(false);
                      }}
                      className="flex items-start gap-2 rounded-lg p-2 text-left transition-colors duration-100 hover:bg-accent"
                    >
                      <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-background">
                        <HugeiconsIcon icon={def.icon} className="size-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">
                          {def.label}
                        </p>
                        <p className="line-clamp-1 text-[10px] text-muted-foreground">
                          {def.description}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </PopoverContent>
        </Popover>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {/* Welcome Screen */}
        <button
          type="button"
          onClick={() => selectNode("welcome")}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs transition-colors duration-120",
            selectedNode === "welcome"
              ? "border-foreground/30 bg-background font-medium text-foreground shadow-xs"
              : "border-transparent text-muted-foreground hover:bg-background/70 hover:text-foreground"
          )}
        >
          <HugeiconsIcon icon={SparklesIcon} className="size-4 shrink-0" />
          <span className="flex-1 truncate">Welcome Screen</span>
          <Badge
            variant={form.settings.welcomeScreen.enabled ? "secondary" : "outline"}
            className="text-[10px]"
          >
            {form.settings.welcomeScreen.enabled ? "On" : "Off"}
          </Badge>
        </button>

        <Separator />

        {/* Questions List */}
        <div className="space-y-1">
          {form.fields.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-4 text-center">
              <p className="text-xs text-muted-foreground">
                No questions yet. Click <strong>Add</strong> above to create your
                first question.
              </p>
            </div>
          ) : (
            form.fields.map((field, index) => {
              const meta = FIELD_TYPE_MAP[field.type];
              const isSelected = selectedNode === field.id;
              const isDragging = dragIndex === index;
              const isDropTarget = dropIndex === index && dragIndex !== null && dragIndex !== index;
              return (
                <div
                  key={field.id}
                  draggable
                  onDragStart={(e) => {
                    setDragIndex(index);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", String(index));
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dropIndex !== index) setDropIndex(index);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIndex !== null && dragIndex !== index) {
                      reorderFields(dragIndex, index);
                    }
                    setDragIndex(null);
                    setDropIndex(null);
                  }}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setDropIndex(null);
                  }}
                  className={cn(
                    "group relative flex items-center gap-2 rounded-lg border px-2.5 py-2 transition-[background-color,border-color,opacity] duration-120",
                    isSelected
                      ? "border-foreground/30 bg-background text-foreground shadow-xs"
                      : "border-transparent text-muted-foreground hover:bg-background/70 hover:text-foreground",
                    isDragging && "opacity-45",
                    isDropTarget && "border-t-2 border-t-foreground"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => selectNode(field.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span className="flex size-5 shrink-0 items-center justify-center rounded bg-muted font-mono text-[10px] font-semibold tabular-nums text-foreground">
                      {index + 1}
                    </span>
                    <HugeiconsIcon
                      icon={meta.icon}
                      className="size-3.5 shrink-0 opacity-75"
                    />
                    <span className="truncate text-xs font-medium">
                      {field.label || "Untitled question"}
                    </span>
                    {field.isRequired && (
                      <span
                        title="Required"
                        className="size-1.5 shrink-0 rounded-full bg-destructive"
                      />
                    )}
                  </button>

                  <div
                    className={cn(
                      "flex shrink-0 items-center gap-0.5 transition-opacity duration-120",
                      isSelected
                        ? "opacity-100"
                        : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => moveField(field.id, "up")}
                      disabled={index === 0}
                      aria-label="Move up"
                      className="flex size-6 items-center justify-center rounded hover:bg-accent disabled:opacity-30"
                    >
                      <HugeiconsIcon icon={ArrowUp01Icon} className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveField(field.id, "down")}
                      disabled={index === form.fields.length - 1}
                      aria-label="Move down"
                      className="flex size-6 items-center justify-center rounded hover:bg-accent disabled:opacity-30"
                    >
                      <HugeiconsIcon icon={ArrowDown01Icon} className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateField(field.id)}
                      aria-label="Duplicate question"
                      className="flex size-6 items-center justify-center rounded hover:bg-accent"
                    >
                      <HugeiconsIcon icon={Copy01Icon} className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteField(field.id)}
                      aria-label="Delete question"
                      className="flex size-6 items-center justify-center rounded text-destructive hover:bg-destructive/10"
                    >
                      <HugeiconsIcon icon={Delete02Icon} className="size-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <Separator />

        {/* Thank You Screen */}
        <button
          type="button"
          onClick={() => selectNode("thank_you")}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs transition-colors duration-120",
            selectedNode === "thank_you"
              ? "border-foreground/30 bg-background font-medium text-foreground shadow-xs"
              : "border-transparent text-muted-foreground hover:bg-background/70 hover:text-foreground"
          )}
        >
          <HugeiconsIcon
            icon={CheckmarkCircle02Icon}
            className="size-4 shrink-0"
          />
          <span className="flex-1 truncate">Thank You Screen</span>
        </button>
      </div>
    </aside>
  );
}
