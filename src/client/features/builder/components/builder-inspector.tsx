import { useAuth } from "@/client/features/auth/hooks/useAuth";
import {
  FONT_PAIRING_META,
  THEME_PRESETS,
} from "@/client/lib/theme";
import { toDatetimeLocalValue } from "@/client/lib/utils";
import type {
  BorderRadiusStyle,
  FieldType,
  FontPairing,
  PublicLimitMode,
} from "@/shared/schemas/form.schema";
import { resolvePipedText } from "@/shared/schemas/logic-engine";
import { useBuilderStore } from "../store/useBuilderStore";
import { FIELD_TYPE_LIST } from "./field-type-meta";
import { LogicRuleEditor } from "./logic-rule-editor";
import { AiSettings } from "@/client/features/ai/components/ai-settings";
import { AutomationSettings } from "@/client/features/automation/components/automation-settings";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/client/components/ui/tabs";
import { Label } from "@/client/components/ui/label";
import { Input } from "@/client/components/ui/input";
import { Switch } from "@/client/components/ui/switch";
import { Checkbox } from "@/client/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";
import { Separator } from "@/client/components/ui/separator";
import { cn } from "@/client/lib/utils";

const PIPE_NONE = "__none__";

function truncateLabel(text: string, max = 44): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function BuilderInspector() {
  const { data: auth } = useAuth();
  const form = useBuilderStore((s) => s.form);
  const selectedNode = useBuilderStore((s) => s.selectedNode);
  const inspectorTab = useBuilderStore((s) => s.inspectorTab);
  const setInspectorTab = useBuilderStore((s) => s.setInspectorTab);
  const updateMeta = useBuilderStore((s) => s.updateMeta);
  const updateTheme = useBuilderStore((s) => s.updateTheme);
  const updateSettings = useBuilderStore((s) => s.updateSettings);
  const updateField = useBuilderStore((s) => s.updateField);

  if (!form) return null;

  const activeField = form.fields.find((f) => f.id === selectedNode) ?? null;

  // Questions that can act as a logic/piping source (everything but self).
  const sourceFields = form.fields.filter((f) => f.id !== activeField?.id);
  const hiddenFieldIds = form.settings.hiddenFieldIds;
  const hiddenDefaults = form.settings.hiddenDefaults;

  const toggleHiddenField = (fieldId: string, hidden: boolean) => {
    const nextIds = hidden
      ? Array.from(new Set([...hiddenFieldIds, fieldId]))
      : hiddenFieldIds.filter((id) => id !== fieldId);
    const nextDefaults = { ...hiddenDefaults };
    if (!hidden) {
      delete nextDefaults[fieldId];
    }
    updateSettings({ hiddenFieldIds: nextIds, hiddenDefaults: nextDefaults });
  };

  const setHiddenDefault = (fieldId: string, value: string) => {
    updateSettings({
      hiddenDefaults: { ...hiddenDefaults, [fieldId]: value },
    });
  };

  // Live preview of the piped label (uses each question's own label as a
  // stand-in answer so the owner sees how `{fieldId}` resolves).
  const pipedPreview = activeField
    ? resolvePipedText(
        activeField.label,
        form.fields,
        Object.fromEntries(
          form.fields.map((f) => [f.id, f.label || `[${f.id}]`])
        )
      )
    : "";

  const handleChangeFieldType = (nextType: FieldType) => {
    if (!activeField || activeField.type === nextType) return;
    const needsChoices =
      nextType === "single_choice" ||
      nextType === "multiple_choice" ||
      nextType === "dropdown";
    updateField(activeField.id, {
      type: nextType,
      options: needsChoices
        ? {
            choices:
              activeField.options.choices &&
              activeField.options.choices.length > 0
                ? activeField.options.choices
                : [
                    { id: crypto.randomUUID(), label: "Option A" },
                    { id: crypto.randomUUID(), label: "Option B" },
                  ],
          }
        : nextType === "rating"
          ? {
              rating: activeField.options.rating ?? {
                min: 1,
                max: 5,
                minLabel: "Poor",
                maxLabel: "Excellent",
              },
            }
          : {},
    });
  };

  return (
    <aside className="flex h-full w-full flex-col border-l border-border bg-card lg:w-80 lg:shrink-0">
      <Tabs
        value={inspectorTab}
        onValueChange={(val) =>
          setInspectorTab(val as "field" | "design" | "settings" | "logic")
        }
        className="flex h-full flex-col gap-0"
      >
        <div className="border-b border-border px-3 py-2.5">
          <TabsList className="w-full">
            <TabsTrigger value="field">Question</TabsTrigger>
            <TabsTrigger value="design">Design</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="logic">Logika</TabsTrigger>
          </TabsList>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {/* Question Tab */}
          <TabsContent value="field" className="space-y-5">
            {!activeField ? (
              <div className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
                Select a question in the left outline to configure its type and
                validation rules.
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label>Question type</Label>
                  <Select
                    value={activeField.type}
                    onValueChange={(val) => {
                      if (val) handleChangeFieldType(val as FieldType);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FIELD_TYPE_LIST.map((def) => (
                        <SelectItem key={def.type} value={def.type}>
                          {def.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div>
                    <Label htmlFor="field-required-switch">Required</Label>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Respondent must answer before submitting
                    </p>
                  </div>
                  <Switch
                    id="field-required-switch"
                    checked={activeField.isRequired}
                    onCheckedChange={(checked) =>
                      updateField(activeField.id, { isRequired: checked })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Sisipkan jawaban dari pertanyaan lain</Label>
                  <Select
                    value={activeField.pipeFrom ?? PIPE_NONE}
                    onValueChange={(val) =>
                      updateField(activeField.id, {
                        pipeFrom:
                          !val || val === PIPE_NONE ? null : String(val),
                      })
                    }
                  >
                    <SelectTrigger size="sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={PIPE_NONE}>
                        Tanpa sisipan jawaban
                      </SelectItem>
                      {sourceFields.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {truncateLabel(option.label || "Pertanyaan tanpa judul")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    Pakai <code className="font-mono">{"{id}"}</code> di judul
                    atau deskripsi pertanyaan. Contoh: Halo{" "}
                    <code className="font-mono">{"{nama}"}</code>, apa kabar?
                  </p>
                  {activeField.pipeFrom && (
                    <p className="rounded-lg border border-border bg-muted/40 p-2 text-[11px] leading-relaxed text-foreground">
                      <span className="font-medium">Pratinjau: </span>
                      {pipedPreview}
                    </p>
                  )}
                </div>

                {(activeField.type === "short_text" ||
                  activeField.type === "long_text") && (
                  <div className="space-y-3">
                    <Separator />
                    <p className="text-xs font-semibold text-foreground">
                      Validation
                    </p>
                    {activeField.type === "short_text" && (
                      <div className="space-y-1.5">
                        <Label>Format</Label>
                        <Select
                          value={activeField.validation.format ?? "none"}
                          onValueChange={(val) =>
                            updateField(activeField.id, {
                              validation: {
                                ...activeField.validation,
                                format: (val ?? "none") as
                                  | "none"
                                  | "email"
                                  | "url",
                              },
                            })
                          }
                        >
                          <SelectTrigger size="sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Any text</SelectItem>
                            <SelectItem value="email">Email address</SelectItem>
                            <SelectItem value="url">Website URL</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <Label htmlFor="val-min-len">Min chars</Label>
                        <Input
                          id="val-min-len"
                          type="number"
                          min={0}
                          placeholder="0"
                          value={activeField.validation.minLength ?? ""}
                          onChange={(e) =>
                            updateField(activeField.id, {
                              validation: {
                                ...activeField.validation,
                                minLength: e.target.value
                                  ? Number(e.target.value)
                                  : null,
                              },
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="val-max-len">Max chars</Label>
                        <Input
                          id="val-max-len"
                          type="number"
                          min={1}
                          placeholder="No limit"
                          value={activeField.validation.maxLength ?? ""}
                          onChange={(e) =>
                            updateField(activeField.id, {
                              validation: {
                                ...activeField.validation,
                                maxLength: e.target.value
                                  ? Number(e.target.value)
                                  : null,
                              },
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeField.type === "number" && (
                  <div className="space-y-3">
                    <Separator />
                    <p className="text-xs font-semibold text-foreground">
                      Numeric Range
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <Label htmlFor="val-num-min">Min value</Label>
                        <Input
                          id="val-num-min"
                          type="number"
                          placeholder="Any"
                          value={activeField.validation.min ?? ""}
                          onChange={(e) =>
                            updateField(activeField.id, {
                              validation: {
                                ...activeField.validation,
                                min:
                                  e.target.value !== ""
                                    ? Number(e.target.value)
                                    : null,
                              },
                            })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="val-num-max">Max value</Label>
                        <Input
                          id="val-num-max"
                          type="number"
                          placeholder="Any"
                          value={activeField.validation.max ?? ""}
                          onChange={(e) =>
                            updateField(activeField.id, {
                              validation: {
                                ...activeField.validation,
                                max:
                                  e.target.value !== ""
                                    ? Number(e.target.value)
                                    : null,
                              },
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeField.type === "rating" && (
                  <div className="space-y-3">
                    <Separator />
                    <p className="text-xs font-semibold text-foreground">
                      Rating Scale
                    </p>
                    <div className="space-y-1.5">
                      <Label>Steps (1 to N)</Label>
                      <Select
                        value={String(activeField.options.rating?.max ?? 5)}
                        onValueChange={(val) =>
                          updateField(activeField.id, {
                            options: {
                              ...activeField.options,
                              rating: {
                                min: 1,
                                max: Number(val ?? 5),
                                minLabel:
                                  activeField.options.rating?.minLabel ?? "Poor",
                                maxLabel:
                                  activeField.options.rating?.maxLabel ??
                                  "Excellent",
                              },
                            },
                          })
                        }
                      >
                        <SelectTrigger size="sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[3, 4, 5, 7, 10].map((n) => (
                            <SelectItem key={n} value={String(n)}>
                              1 to {n}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <Label>Low label</Label>
                        <Input
                          value={activeField.options.rating?.minLabel ?? ""}
                          onChange={(e) =>
                            updateField(activeField.id, {
                              options: {
                                ...activeField.options,
                                rating: {
                                  min: 1,
                                  max: activeField.options.rating?.max ?? 5,
                                  minLabel: e.target.value,
                                  maxLabel:
                                    activeField.options.rating?.maxLabel ?? "",
                                },
                              },
                            })
                          }
                          placeholder="Poor"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>High label</Label>
                        <Input
                          value={activeField.options.rating?.maxLabel ?? ""}
                          onChange={(e) =>
                            updateField(activeField.id, {
                              options: {
                                ...activeField.options,
                                rating: {
                                  min: 1,
                                  max: activeField.options.rating?.max ?? 5,
                                  minLabel:
                                    activeField.options.rating?.minLabel ?? "",
                                  maxLabel: e.target.value,
                                },
                              },
                            })
                          }
                          placeholder="Excellent"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </TabsContent>

          {/* Design Tab */}
          <TabsContent value="design" className="space-y-5">
            <div className="space-y-2">
              <Label>Layout Mode</Label>
              <div className="grid grid-cols-2 gap-2">
                {(["conversational", "classic"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateMeta({ layoutMode: mode })}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left text-xs transition-colors duration-120",
                      form.layoutMode === mode
                        ? "border-foreground bg-accent font-semibold text-foreground"
                        : "border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <p className="capitalize">{mode}</p>
                    <p className="mt-0.5 text-[10px] font-normal opacity-75">
                      {mode === "conversational"
                        ? "1 question / screen"
                        : "All on 1 page"}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Theme Presets</Label>
              <div className="grid grid-cols-5 gap-1.5">
                {THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.name}
                    onClick={() => updateTheme(preset.theme)}
                    style={{ backgroundColor: preset.theme.backgroundColor }}
                    className="flex h-9 items-center justify-center rounded-lg border border-border transition-transform duration-150 ease-[var(--ease-out)] active:scale-95"
                  >
                    <span
                      style={{ backgroundColor: preset.theme.primaryColor }}
                      className="size-4 rounded-full ring-1 ring-black/15"
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ["primaryColor", "Accent"],
                  ["backgroundColor", "Background"],
                  ["surfaceColor", "Input Surface"],
                  ["textColor", "Text"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <Label>{label}</Label>
                  <div className="flex h-9 items-center gap-2 rounded-lg border border-input bg-background px-2">
                    <input
                      type="color"
                      value={form.theme[key]}
                      onChange={(e) => updateTheme({ [key]: e.target.value })}
                      className="size-5 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span className="font-mono text-xs text-muted-foreground">
                      {form.theme[key]}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <Label>Font Pairing</Label>
              <Select
                value={form.theme.fontPairing}
                onValueChange={(val) =>
                  val && updateTheme({ fontPairing: val as FontPairing })
                }
              >
                <SelectTrigger size="sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(FONT_PAIRING_META) as FontPairing[]).map(
                    (key) => (
                      <SelectItem key={key} value={key}>
                        {FONT_PAIRING_META[key].label}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Corner Style</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {(["sharp", "rounded", "pill"] as BorderRadiusStyle[]).map(
                  (radius) => (
                    <button
                      key={radius}
                      type="button"
                      onClick={() => updateTheme({ borderRadius: radius })}
                      className={cn(
                        "rounded-lg border py-1.5 text-xs capitalize transition-colors",
                        form.theme.borderRadius === radius
                          ? "border-foreground bg-accent font-medium text-foreground"
                          : "border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {radius}
                    </button>
                  )
                )}
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="theme-cover-url">Cover Banner URL</Label>
                <Input
                  id="theme-cover-url"
                  type="url"
                  placeholder="https://images.unsplash.com/..."
                  value={form.theme.coverImageUrl}
                  onChange={(e) =>
                    updateTheme({ coverImageUrl: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="theme-logo-url">Brand Logo URL</Label>
                <Input
                  id="theme-logo-url"
                  type="url"
                  placeholder="https://example.com/logo.png"
                  value={form.theme.logoUrl}
                  onChange={(e) => updateTheme({ logoUrl: e.target.value })}
                />
              </div>
            </div>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="settings-slug">Public Form Slug</Label>
              <div className="flex items-center rounded-lg border border-input bg-muted/30 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/40">
                <span className="px-2.5 font-mono text-xs text-muted-foreground">
                  /f/
                </span>
                <input
                  id="settings-slug"
                  type="text"
                  value={form.slug}
                  onChange={(e) =>
                    updateMeta({
                      slug: e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]/g, "-")
                        .replace(/--+/g, "-"),
                    })
                  }
                  className="h-9 w-full bg-transparent pr-2.5 font-mono text-xs outline-none"
                />
              </div>
            </div>

            <div className="flex items-start justify-between gap-3 rounded-lg border border-border p-3">
              <div>
                <Label htmlFor="require-google-switch">
                  Require Google Login
                </Label>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Enforces <strong>1 Google account = 1 submission</strong> at
                  the database level and auto-fills respondent name & email.
                </p>
              </div>
              <Switch
                id="require-google-switch"
                checked={form.requireGoogleLogin}
                onCheckedChange={(checked) =>
                  updateMeta({ requireGoogleLogin: checked })
                }
              />
            </div>

            {!form.requireGoogleLogin && (
              <div className="space-y-1.5">
                <Label>Public Duplicate Prevention</Label>
                <Select
                  value={form.settings.publicLimitMode}
                  onValueChange={(val) =>
                    val &&
                    updateSettings({
                      publicLimitMode: val as PublicLimitMode,
                    })
                  }
                >
                  <SelectTrigger size="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">
                      Allow multiple responses
                    </SelectItem>
                    <SelectItem value="browser">
                      Soft limit per browser
                    </SelectItem>
                    <SelectItem value="ip_hash">
                      1 response per IP hash (CF-Connecting-IP)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="settings-closes-at">
                Auto-close schedule (optional)
              </Label>
              <Input
                id="settings-closes-at"
                type="datetime-local"
                value={toDatetimeLocalValue(form.closesAt)}
                onChange={(e) => {
                  const val = e.target.value;
                  updateMeta({
                    closesAt: val ? new Date(val).getTime() : null,
                  });
                }}
              />
              {form.closesAt && (
                <button
                  type="button"
                  onClick={() => updateMeta({ closesAt: null })}
                  className="text-xs text-muted-foreground underline hover:text-foreground"
                >
                  Clear close date
                </button>
              )}
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <Label htmlFor="show-progress-switch">Progress bar</Label>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Show completion progress while answering
                </p>
              </div>
              <Switch
                id="show-progress-switch"
                checked={form.settings.showProgressBar}
                onCheckedChange={(checked) =>
                  updateSettings({ showProgressBar: checked })
                }
              />
            </div>

            <Separator />

            <div className="space-y-3">
              <div>
                <Label>Field tersembunyi (parameter URL)</Label>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Field terpilih tidak dirender ke responden. Nilainya diambil
                  dari query parameter URL{" "}
                  <code className="font-mono">?nama-field=...</code> atau dari
                  nilai default di bawah, lalu tetap tersimpan saat submit.
                </p>
              </div>

              {form.fields.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-3 text-[11px] text-muted-foreground">
                  Belum ada pertanyaan yang bisa dijadikan field tersembunyi.
                </p>
              ) : (
                <div className="space-y-2">
                  {form.fields.map((field) => {
                    const isHidden = hiddenFieldIds.includes(field.id);
                    return (
                      <div
                        key={field.id}
                        className="space-y-2 rounded-lg border border-border p-2.5"
                      >
                        <label className="flex cursor-pointer items-start gap-2.5">
                          <Checkbox
                            checked={isHidden}
                            onCheckedChange={(checked) =>
                              toggleHiddenField(field.id, Boolean(checked))
                            }
                            aria-label={`Sembunyikan ${field.label}`}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-medium text-foreground">
                              {field.label || "Pertanyaan tanpa judul"}
                            </span>
                            <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">
                              ?{field.id}
                            </span>
                          </span>
                        </label>
                        {isHidden && (
                          <Input
                            value={hiddenDefaults[field.id] ?? ""}
                            placeholder="Nilai default (opsional)"
                            aria-label={`Nilai default untuk ${field.label}`}
                            onChange={(e) =>
                              setHiddenDefault(field.id, e.target.value)
                            }
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <Separator />

            {auth?.user?.role === "admin" && <>
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-foreground">Asisten AI</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Konfigurasi provider AI untuk pembuatan form dari prompt dan
                  ringkasan jawaban responden.
                </p>
              </div>
              <AiSettings formId={form.id} />
            </div>

            <Separator />

            {/* Automation: outbound webhook + email notification (Paket 3). */}
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Otomasi
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Kirim respons otomatis ke webhook Anda, atau kirim notifikasi
                  email setiap ada jawaban baru.
                </p>
              </div>
              <AutomationSettings formId={form.id} />
            </div>
            </>}
          </TabsContent>

          {/* Logika Tab */}
          <TabsContent value="logic" className="space-y-5">
            {!activeField ? (
              <div className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
                Pilih satu pertanyaan di outline kiri untuk mengatur logika
                bersyarat, lalu tambahkan kondisi tampil/sembunyi/wajib.
              </div>
            ) : (
              <>
                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {activeField.label || "Pertanyaan tanpa judul"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Atur kapan pertanyaan ini muncul atau menjadi wajib.
                  </p>
                </div>

                <LogicRuleEditor
                  field={activeField}
                  fields={form.fields}
                  onChange={(logic) => updateField(activeField.id, { logic })}
                />

                {hiddenFieldIds.includes(activeField.id) && (
                  <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                    Pertanyaan ini ditandai sebagai field tersembunyi, jadi
                    logika di atas dipakai untuk menghitung nilai akhirnya dan
                    pertanyaannya tidak dirender ke responden.
                  </p>
                )}
              </>
            )}
          </TabsContent>
        </div>
      </Tabs>
    </aside>
  );
}
