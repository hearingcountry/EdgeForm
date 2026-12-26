import * as React from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  ComputerIcon,
  RefreshIcon,
  Shield01Icon,
  SmartPhone01Icon,
} from "@hugeicons/core-free-icons";
import { buildThemeStyleVars } from "@/client/lib/theme";
import { cn } from "@/client/lib/utils";
import { useBuilderStore } from "../store/useBuilderStore";
import { FIELD_TYPE_MAP } from "./field-type-meta";
import { FormPlayer } from "@/client/features/player/components/form-player";
import { usePlayerStore } from "@/client/features/player/store/usePlayerStore";
import { Switch } from "@/client/components/ui/switch";
import { Label } from "@/client/components/ui/label";
import { Button } from "@/client/components/ui/button";

export function BuilderCanvas() {
  const form = useBuilderStore((s) => s.form);
  const selectedNode = useBuilderStore((s) => s.selectedNode);
  const previewMode = useBuilderStore((s) => s.previewMode);
  const previewDevice = useBuilderStore((s) => s.previewDevice);
  const setPreviewDevice = useBuilderStore((s) => s.setPreviewDevice);
  const updateField = useBuilderStore((s) => s.updateField);
  const updateSettings = useBuilderStore((s) => s.updateSettings);
  const resetPlayer = usePlayerStore((s) => s.reset);
  const [previewKey, setPreviewKey] = React.useState(0);

  if (!form) return null;

  if (previewMode) {
    return (
      <div className="flex flex-1 flex-col items-center overflow-y-auto bg-muted/40 p-4 sm:p-6">
        <div className="mb-3 flex w-full max-w-3xl items-center justify-between gap-2">
          <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => setPreviewDevice("desktop")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-120",
                previewDevice === "desktop"
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <HugeiconsIcon icon={ComputerIcon} className="size-3.5" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice("mobile")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-120",
                previewDevice === "mobile"
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <HugeiconsIcon icon={SmartPhone01Icon} className="size-3.5" />
              <span>Mobile</span>
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => {
              resetPlayer();
              setPreviewKey((k) => k + 1);
            }}
          >
            <HugeiconsIcon icon={RefreshIcon} className="size-3.5" />
            <span>Restart preview</span>
          </Button>
        </div>

        <div
          className={cn(
            "w-full flex-1 overflow-hidden rounded-2xl border border-border shadow-md transition-[max-width] duration-220 ease-[var(--ease-out)]",
            previewDevice === "mobile" ? "max-w-[390px]" : "max-w-3xl"
          )}
        >
          <FormPlayer
            key={previewKey}
            form={{
              id: form.id,
              slug: form.slug,
              title: form.title,
              description: form.description,
              layoutMode: form.layoutMode,
              theme: form.theme,
              settings: form.settings,
              requireGoogleLogin: form.requireGoogleLogin,
              isClosed: false,
              isPreview: true,
              closesAt: form.closesAt,
              fields: form.fields,
            }}
            respondent={
              form.requireGoogleLogin
                ? {
                    email: "preview@example.com",
                    name: "Preview Respondent",
                    avatarUrl: null,
                  }
                : null
            }
            alreadySubmitted={null}
            embedded
          />
        </div>
      </div>
    );
  }

  const themeStyle = buildThemeStyleVars(form.theme);
  const activeFieldIndex = form.fields.findIndex((f) => f.id === selectedNode);
  const activeField =
    activeFieldIndex >= 0 ? form.fields[activeFieldIndex] : null;

  return (
    <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto bg-muted/35 p-4 sm:p-8">
      <div
        style={{
          ...themeStyle,
          backgroundColor: "var(--form-bg)",
          color: "var(--form-text)",
          fontFamily: "var(--form-body-font)",
        }}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border shadow-sm"
      >
        {form.theme.coverImageUrl && (
          <div className="h-32 w-full overflow-hidden border-b border-current/10">
            <img
              src={form.theme.coverImageUrl}
              alt="Form cover"
              className="size-full object-cover"
            />
          </div>
        )}

        <div className="p-6 sm:p-10">
          {form.theme.logoUrl && (
            <img
              src={form.theme.logoUrl}
              alt="Form logo"
              className="mb-5 h-9 w-auto max-w-36 object-contain"
            />
          )}

          {selectedNode === "welcome" ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-current/10 pb-3">
                <span className="text-xs font-semibold uppercase tracking-wider opacity-60">
                  Welcome Screen
                </span>
                <div className="flex items-center gap-2">
                  <Label
                    htmlFor="welcome-enabled-toggle"
                    className="text-xs text-current opacity-80"
                  >
                    Show screen
                  </Label>
                  <Switch
                    id="welcome-enabled-toggle"
                    checked={form.settings.welcomeScreen.enabled}
                    onCheckedChange={(checked) =>
                      updateSettings({
                        welcomeScreen: {
                          ...form.settings.welcomeScreen,
                          enabled: checked,
                        },
                      })
                    }
                  />
                </div>
              </div>

              <input
                type="text"
                value={form.settings.welcomeScreen.title}
                onChange={(e) =>
                  updateSettings({
                    welcomeScreen: {
                      ...form.settings.welcomeScreen,
                      title: e.target.value,
                    },
                  })
                }
                placeholder={form.title || "Welcome title..."}
                style={{ fontFamily: "var(--form-heading-font)" }}
                className="w-full bg-transparent text-3xl font-semibold tracking-tight outline-none placeholder:opacity-35"
              />

              <textarea
                rows={3}
                value={form.settings.welcomeScreen.description}
                onChange={(e) =>
                  updateSettings({
                    welcomeScreen: {
                      ...form.settings.welcomeScreen,
                      description: e.target.value,
                    },
                  })
                }
                placeholder="Add a brief welcome message explaining what this form is for..."
                className="w-full resize-none bg-transparent text-base leading-relaxed opacity-80 outline-none placeholder:opacity-40"
              />

              {form.requireGoogleLogin && (
                <div className="inline-flex items-center gap-2 rounded-full border border-current/15 px-3 py-1 text-xs opacity-75">
                  <HugeiconsIcon icon={Shield01Icon} className="size-3.5" />
                  <span>Respondents will sign in with Google before starting</span>
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <div
                  style={{
                    backgroundColor: "var(--form-primary)",
                    color: "var(--form-primary-fg)",
                    borderRadius: "var(--form-radius)",
                  }}
                  className="inline-flex h-10 items-center gap-2 px-4 text-sm font-semibold"
                >
                  <input
                    type="text"
                    value={form.settings.welcomeScreen.buttonText}
                    onChange={(e) =>
                      updateSettings({
                        welcomeScreen: {
                          ...form.settings.welcomeScreen,
                          buttonText: e.target.value,
                        },
                      })
                    }
                    aria-label="Start button text"
                    className="w-28 bg-transparent text-center font-semibold outline-none"
                  />
                  <HugeiconsIcon icon={ArrowRight01Icon} className="size-4" />
                </div>
              </div>
            </div>
          ) : selectedNode === "thank_you" ? (
            <div className="space-y-5">
              <div className="inline-flex size-11 items-center justify-center rounded-xl bg-current/10">
                <HugeiconsIcon
                  icon={CheckmarkCircle02Icon}
                  className="size-6"
                />
              </div>

              <input
                type="text"
                value={form.settings.thankYouScreen.title}
                onChange={(e) =>
                  updateSettings({
                    thankYouScreen: {
                      ...form.settings.thankYouScreen,
                      title: e.target.value,
                    },
                  })
                }
                placeholder="Thank you title..."
                style={{ fontFamily: "var(--form-heading-font)" }}
                className="w-full bg-transparent text-3xl font-semibold tracking-tight outline-none placeholder:opacity-35"
              />

              <textarea
                rows={3}
                value={form.settings.thankYouScreen.description}
                onChange={(e) =>
                  updateSettings({
                    thankYouScreen: {
                      ...form.settings.thankYouScreen,
                      description: e.target.value,
                    },
                  })
                }
                placeholder="Write a closing confirmation note..."
                className="w-full resize-none bg-transparent text-base leading-relaxed opacity-80 outline-none placeholder:opacity-40"
              />

              <div className="grid gap-3 rounded-xl border border-current/12 p-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium opacity-70">
                    Redirect URL (optional, https://)
                  </label>
                  <input
                    type="url"
                    value={form.settings.thankYouScreen.redirectUrl}
                    onChange={(e) =>
                      updateSettings({
                        thankYouScreen: {
                          ...form.settings.thankYouScreen,
                          redirectUrl: e.target.value,
                        },
                      })
                    }
                    placeholder="https://yoursite.com/thanks"
                    style={{ backgroundColor: "var(--form-surface)" }}
                    className="h-9 w-full rounded-md border border-current/15 px-3 text-xs outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium opacity-70">
                    Redirect button label
                  </label>
                  <input
                    type="text"
                    value={form.settings.thankYouScreen.redirectLabel}
                    onChange={(e) =>
                      updateSettings({
                        thankYouScreen: {
                          ...form.settings.thankYouScreen,
                          redirectLabel: e.target.value,
                        },
                      })
                    }
                    placeholder="Continue"
                    style={{ backgroundColor: "var(--form-surface)" }}
                    className="h-9 w-full rounded-md border border-current/15 px-3 text-xs outline-none"
                  />
                </div>
              </div>
            </div>
          ) : activeField ? (
            <div className="space-y-5">
              {/* Paper card uses form colours, so app tokens (text-destructive) are too faint here. */}
              <div className="flex items-center gap-2 text-xs font-medium opacity-80">
                <span className="font-mono tabular-nums">
                  Question {activeFieldIndex + 1}
                </span>
                <span>·</span>
                <span>{FIELD_TYPE_MAP[activeField.type].label}</span>
                {activeField.isRequired && (
                  <span className="text-red-700">Required</span>
                )}
              </div>

              <input
                type="text"
                value={activeField.label}
                onChange={(e) =>
                  updateField(activeField.id, { label: e.target.value })
                }
                placeholder="Type your question here..."
                style={{ fontFamily: "var(--form-heading-font)" }}
                className="w-full bg-transparent text-2xl font-semibold tracking-tight outline-none placeholder:opacity-35 sm:text-3xl"
              />

              <input
                type="text"
                value={activeField.description}
                onChange={(e) =>
                  updateField(activeField.id, { description: e.target.value })
                }
                placeholder="Add optional helper text or instructions..."
                className="w-full bg-transparent text-sm opacity-75 outline-none placeholder:opacity-40"
              />

              {/* Live Field Surface Editor */}
              {(activeField.type === "short_text" ||
                activeField.type === "long_text" ||
                activeField.type === "number") && (
                <input
                  type="text"
                  value={activeField.placeholder}
                  onChange={(e) =>
                    updateField(activeField.id, { placeholder: e.target.value })
                  }
                  placeholder="Edit placeholder hint..."
                  style={{
                    borderRadius: "var(--form-radius)",
                    backgroundColor: "var(--form-surface)",
                  }}
                  className="h-11 w-full border border-dashed border-current/20 px-4 text-sm opacity-75 outline-none focus:border-solid"
                />
              )}

              {(activeField.type === "single_choice" ||
                activeField.type === "multiple_choice" ||
                activeField.type === "dropdown") && (
                <div className="space-y-2 pt-1">
                  {(activeField.options.choices ?? []).map((choice, idx) => (
                    <div
                      key={choice.id}
                      style={{
                        borderRadius: "var(--form-radius)",
                        backgroundColor: "var(--form-surface)",
                      }}
                      className="flex items-center gap-2.5 border border-current/15 px-3 py-2"
                    >
                      <span className="flex size-5 shrink-0 items-center justify-center rounded border border-current/20 font-mono text-[10px] opacity-70">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <input
                        type="text"
                        value={choice.label}
                        onChange={(e) => {
                          const next = (activeField.options.choices ?? []).map(
                            (item) =>
                              item.id === choice.id
                                ? { ...item, label: e.target.value }
                                : item
                          );
                          updateField(activeField.id, {
                            options: { ...activeField.options, choices: next },
                          });
                        }}
                        className="flex-1 bg-transparent text-sm outline-none"
                      />
                      {(activeField.options.choices?.length ?? 0) > 1 && (
                        <button
                          type="button"
                          aria-label="Remove option"
                          onClick={() => {
                            const next = (
                              activeField.options.choices ?? []
                            ).filter((item) => item.id !== choice.id);
                            updateField(activeField.id, {
                              options: { ...activeField.options, choices: next },
                            });
                          }}
                          className="rounded p-1 opacity-55 hover:opacity-100"
                        >
                          <HugeiconsIcon
                            icon={Cancel01Icon}
                            className="size-3.5"
                          />
                        </button>
                      )}
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const current = activeField.options.choices ?? [];
                      updateField(activeField.id, {
                        options: {
                          ...activeField.options,
                          choices: [
                            ...current,
                            {
                              id: crypto.randomUUID(),
                              label: `Option ${current.length + 1}`,
                            },
                          ],
                        },
                      });
                    }}
                  >
                    <HugeiconsIcon icon={Add01Icon} className="size-3.5" />
                    <span>Add option</span>
                  </Button>
                </div>
              )}

              {activeField.type === "rating" && (
                <div className="space-y-2 pt-1">
                  <div
                    className="grid gap-2"
                    style={{
                      gridTemplateColumns: `repeat(${
                        (activeField.options.rating?.max ?? 5) -
                        (activeField.options.rating?.min ?? 1) +
                        1
                      }, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from(
                      {
                        length:
                          (activeField.options.rating?.max ?? 5) -
                          (activeField.options.rating?.min ?? 1) +
                          1,
                      },
                      (_, i) => (activeField.options.rating?.min ?? 1) + i
                    ).map((score) => (
                      <div
                        key={score}
                        style={{
                          borderRadius: "var(--form-radius)",
                          backgroundColor: "var(--form-surface)",
                        }}
                        className="flex h-11 items-center justify-center border border-current/15 font-mono text-sm font-semibold opacity-80"
                      >
                        {score}
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between text-xs opacity-65">
                    <span>{activeField.options.rating?.minLabel || ""}</span>
                    <span>{activeField.options.rating?.maxLabel || ""}</span>
                  </div>
                </div>
              )}

              {activeField.type === "date" && (
                <div
                  style={{
                    borderRadius: "var(--form-radius)",
                    backgroundColor: "var(--form-surface)",
                  }}
                  className="inline-flex h-11 w-56 items-center border border-current/15 px-4 text-sm opacity-60"
                >
                  YYYY-MM-DD
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm opacity-70">
              Select a screen or question from the left outline to start editing.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
