import * as React from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  ArrowRight01Icon,
  ArrowUp01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  LockPasswordIcon,
  Shield01Icon,
} from "@hugeicons/core-free-icons";
import { toast } from "sonner";
import type {
  FormField,
  FormSettings,
  FormTheme,
  LayoutMode,
} from "@/shared/types";
import type { FunnelEventType } from "@/shared/schemas/funnel.schema";
import {
  validateDynamicAnswers,
  validateFieldAnswer,
} from "@/shared/schemas/submission.schema";
import { resolvePipedText } from "@/shared/schemas/logic-engine";
import { api, ApiClientError } from "@/client/lib/api";
import { funnelApi, getFunnelVisitorKey } from "@/client/lib/api-funnel";
import { buildThemeStyleVars } from "@/client/lib/theme";
import { cn, formatDateTime } from "@/client/lib/utils";
import { usePlayerStore } from "../store/usePlayerStore";
import { useFormLogic } from "@/client/features/logic/hooks/useFormLogic";
import { FieldRenderer } from "./field-renderer";
import { Progress } from "@/client/components/ui/progress";
import { Kbd } from "@/client/components/ui/kbd";
import { GoogleSignInButton } from "@/client/features/auth/components/google-sign-in-button";
import { useAuth, useDevLogin, useLogout } from "@/client/features/auth/hooks/useAuth";

export interface FormPlayerFormModel {
  updatedAt?: number;
  id: string;
  slug: string;
  title: string;
  description: string;
  layoutMode: LayoutMode;
  theme: FormTheme;
  settings: FormSettings;
  requireGoogleLogin: boolean;
  isClosed: boolean;
  isPreview: boolean;
  closesAt: number | null;
  fields: FormField[];
}

interface FormPlayerProps {
  form: FormPlayerFormModel;
  respondent: {
    email: string;
    name: string;
    avatarUrl: string | null;
  } | null;
  alreadySubmitted: {
    submittedAt: number;
    reason: "google_account" | "ip_limit";
  } | null;
  embedded?: boolean;
  onRefresh?: () => void;
}

const CHOICE_KEYS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function getBrowserLimitKey(formId: string): string {
  return `edgeform_submitted_${formId}`;
}

export function FormPlayer({
  form,
  respondent,
  alreadySubmitted,
  embedded = false,
  onRefresh,
}: FormPlayerProps) {
  const { data: authInfo } = useAuth();
  const devLogin = useDevLogin();
  const logout = useLogout();
  const [submitting, setSubmitting] = React.useState(false);
  const [browserAlreadySubmitted, setBrowserAlreadySubmitted] =
    React.useState(false);

  const {
    formSlug,
    screen,
    stepIndex,
    direction,
    answers,
    errors,
    thankYouScreen,
    initForm,
    startQuestions,
    setAnswer,
    setFieldError,
    setErrors,
    goNext,
    goBack,
    jumpToStep,
    syncStep,
    completeSubmission,
    reset,
  } = usePlayerStore();

  const draftKey = JSON.stringify([form.id, form.updatedAt, respondent?.email ?? null, form.isPreview]);
  const showWelcome =
    form.settings.welcomeScreen.enabled ||
    (form.requireGoogleLogin && !respondent);

  React.useEffect(() => {
    initForm(draftKey, showWelcome);
  }, [draftKey, showWelcome, initForm]);

  const { visibleFields, renderableFields, mergedAnswers } =
    useFormLogic(form.fields, form.settings, answers);

  const visibleTotal = visibleFields.length;
  const questionCount = renderableFields.length;
  const currentField = visibleFields[stepIndex];

  // --- Funnel telemetry ---------------------------------------------------
  // A per-tab visitor key drives "opened"/"started"/"abandoned" milestones so
  // the owner can see where respondents drop off. All sends are best-effort and
  // never block or fail the player.
  const funnelVisitorKey = React.useMemo(
    () => getFunnelVisitorKey(form.slug),
    [form.slug]
  );
  const funnelTrackedRef = React.useRef({ opened: false, started: false });
  const funnelFieldsRef = React.useRef(new Set<string>());
  const submittedRef = React.useRef(false);
  const currentFieldIdRef = React.useRef<string | null>(null);

  const trackFunnel = React.useCallback(
    (event: FunnelEventType, fieldId?: string) => {
      if (!funnelVisitorKey || form.isPreview || embedded) return;
      void funnelApi
        .track(form.slug, event, funnelVisitorKey, { fieldId })
        .catch(() => {
          // telemetry is best-effort
        });
    },
    [embedded, form.isPreview, form.slug, funnelVisitorKey]
  );

  React.useEffect(() => {
    if (funnelTrackedRef.current.opened) return;
    if (form.isPreview || embedded) return;
    funnelTrackedRef.current.opened = true;
    trackFunnel("opened");
  }, [embedded, form.isPreview, trackFunnel]);

  const markStarted = React.useCallback(
    (fieldId?: string) => {
      if (fieldId) {
        if (funnelFieldsRef.current.has(fieldId)) return;
        funnelFieldsRef.current.add(fieldId);
      } else if (funnelTrackedRef.current.started) {
        return;
      }
      funnelTrackedRef.current.started = true;
      trackFunnel("started", fieldId);
    },
    [trackFunnel]
  );

  React.useEffect(() => {
    currentFieldIdRef.current = currentField?.id ?? null;
  }, [currentField]);

  // Abandon signal: fire once when the tab is hidden/closed before submitting.
  React.useEffect(() => {
    if (!funnelVisitorKey || form.isPreview || embedded) return;

    const handleAbandon = () => {
      if (submittedRef.current) return;
      funnelApi.trackBeacon(form.slug, "abandoned", funnelVisitorKey, {
        fieldId: currentFieldIdRef.current ?? undefined,
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") handleAbandon();
    };

    window.addEventListener("beforeunload", handleAbandon);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("beforeunload", handleAbandon);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [embedded, form.isPreview, form.slug, funnelVisitorKey]);

  React.useEffect(() => {
    if (
      !form.isPreview &&
      !form.requireGoogleLogin &&
      form.settings.publicLimitMode === "browser"
    ) {
      try {
        setBrowserAlreadySubmitted(
          Boolean(localStorage.getItem(getBrowserLimitKey(form.id)))
        );
      } catch {
        setBrowserAlreadySubmitted(false);
      }
    } else {
      setBrowserAlreadySubmitted(false);
    }
  }, [form.id, form.isPreview, form.requireGoogleLogin, form.settings.publicLimitMode]);

  const themeStyle = React.useMemo(
    () => buildThemeStyleVars(form.theme),
    [form.theme]
  );

  // Keep the step index inside the currently-visible range when logic hides the
  // question the respondent was on (e.g. a previous answer changed visibility).
  React.useEffect(() => {
    if (visibleTotal === 0) return;
    if (stepIndex > visibleTotal - 1) {
      syncStep(visibleTotal - 1);
    }
  }, [stepIndex, syncStep, visibleTotal]);

  const handleSubmit = React.useCallback(async () => {
    const validation = validateDynamicAnswers(
      visibleFields,
      mergedAnswers
    );
    if (!validation.valid) {
      setErrors(validation.errors);
      const firstInvalidId = visibleFields.find(
        (f) => validation.errors[f.id]
      )?.id;
      const firstInvalidIndex = visibleFields.findIndex(
        (f) => f.id === firstInvalidId
      );
      if (firstInvalidIndex >= 0) {
        if (form.layoutMode === "conversational") {
          jumpToStep(firstInvalidIndex);
        } else {
          const invalidField = visibleFields[firstInvalidIndex]!;
          const targetEl =
            document.getElementById(`field-${invalidField.id}`) ??
            document.getElementById(`label-${invalidField.id}`);
          targetEl?.scrollIntoView({ behavior: "smooth", block: "center" });
          if (targetEl instanceof HTMLElement) {
            targetEl.focus({ preventScroll: true });
          }
        }
      }
      toast.error("Please review the highlighted fields.");
      return;
    }

    if (form.isPreview || embedded) {
      completeSubmission(form.settings.thankYouScreen);
      toast.success("Preview submitted (not saved to database)");
      return;
    }

    setSubmitting(true);
    try {
      // Use the same answer snapshot as the on-screen conditions. The server
      // stores only visible answers and configured hidden values.
      const result = await api.player.submit(form.slug, mergedAnswers, funnelVisitorKey ?? undefined);
      if (
        !form.requireGoogleLogin &&
        form.settings.publicLimitMode === "browser"
      ) {
        try {
          localStorage.setItem(getBrowserLimitKey(form.id), String(Date.now()));
        } catch {
          // ignore storage quota failures
        }
      }
      completeSubmission(result.thankYouScreen);
      // The server records "submitted" from the vid on the submit request.
      submittedRef.current = true;
    } catch (err) {
      if (err instanceof ApiClientError) {
        const fieldErrors = err.details?.fieldErrors as
          | Record<string, string>
          | undefined;
        if (fieldErrors) {
          setErrors(fieldErrors);
        }
        toast.error(err.message);
        if (err.code === "ALREADY_SUBMITTED" && onRefresh) {
          onRefresh();
        }
      } else {
        toast.error("Unable to submit response. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }, [
    completeSubmission,
    embedded,
    form.fields,
    form.id,
    form.isPreview,
    form.layoutMode,
    form.requireGoogleLogin,
    form.settings.publicLimitMode,
    form.settings.thankYouScreen,
    form.slug,
    jumpToStep,
    mergedAnswers,
    onRefresh,
    setErrors,
    funnelVisitorKey,
    visibleFields,
  ]);

  const handleStepNext = React.useCallback(() => {
    if (!currentField) return;
    const result = validateFieldAnswer(
      currentField,
      mergedAnswers[currentField.id]
    );
    if (!result.ok) {
      setFieldError(currentField.id, result.error);
      return;
    }
    if (stepIndex >= visibleTotal - 1) {
      void handleSubmit();
    } else {
      goNext(visibleTotal);
    }
  }, [
    currentField,
    goNext,
    handleSubmit,
    mergedAnswers,
    setFieldError,
    stepIndex,
    visibleTotal,
  ]);

  // Welcome Screen Enter shortcut (Jakob's Law: press Enter to begin)
  React.useEffect(() => {
    if (
      screen !== "welcome" ||
      form.isClosed ||
      alreadySubmitted ||
      browserAlreadySubmitted ||
      (form.requireGoogleLogin && !respondent && !embedded)
    ) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        markStarted(currentField?.id);
        startQuestions();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    alreadySubmitted,
    browserAlreadySubmitted,
    currentField,
    embedded,
    form.isClosed,
    form.requireGoogleLogin,
    markStarted,
    respondent,
    screen,
    startQuestions,
  ]);

  // Record each reached conversation step and each answered classic field.
  // Without a welcome screen, the first visible answer starts the session.
  React.useEffect(() => {
    if (
      formSlug !== draftKey ||
      screen !== "questions" ||
      form.isClosed ||
      alreadySubmitted ||
      browserAlreadySubmitted
    ) return;

    for (const field of visibleFields) {
      const value = answers[field.id];
      if (
        value !== undefined &&
        value !== null &&
        value !== "" &&
        !(Array.isArray(value) && value.length === 0)
      ) {
        markStarted(field.id);
      }
    }

    if (form.layoutMode === "conversational" && funnelTrackedRef.current.started) {
      markStarted(currentField?.id);
    }
  }, [
    alreadySubmitted,
    answers,
    browserAlreadySubmitted,
    currentField,
    form.isClosed,
    form.layoutMode,
    draftKey,
    formSlug,
    markStarted,
    screen,
    visibleFields,
  ]);

  // Conversational keyboard shortcuts (instant, no animation delay on keyboard input)
  React.useEffect(() => {
    if (
      form.layoutMode !== "conversational" ||
      screen !== "questions" ||
      !currentField ||
      form.isClosed
    ) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (e.key === "Enter" && !isTyping) {
        e.preventDefault();
        handleStepNext();
        return;
      }

      if (e.altKey && e.key === "ArrowUp") {
        e.preventDefault();
        goBack(form.settings.welcomeScreen.enabled);
        return;
      }
      if (e.altKey && e.key === "ArrowDown") {
        e.preventDefault();
        handleStepNext();
        return;
      }

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      // Single/Multiple choice letter shortcuts (A, B, C...)
      if (
        currentField.type === "single_choice" ||
        currentField.type === "multiple_choice"
      ) {
        const idx = CHOICE_KEYS.indexOf(e.key.toUpperCase());
        const choice = idx >= 0 ? currentField.options.choices?.[idx] : null;
        if (choice) {
          e.preventDefault();
          if (currentField.type === "single_choice") {
            setAnswer(currentField.id, choice.label);
          } else {
            const prev = Array.isArray(answers[currentField.id])
              ? (answers[currentField.id] as string[])
              : [];
            setAnswer(
              currentField.id,
              prev.includes(choice.label)
                ? prev.filter((item) => item !== choice.label)
                : [...prev, choice.label]
            );
          }
        }
      }

      // Rating numeric shortcuts (1-9)
      if (currentField.type === "rating") {
        const num = Number(e.key);
        const min = currentField.options.rating?.min ?? 1;
        const max = currentField.options.rating?.max ?? 5;
        if (Number.isInteger(num) && num >= min && num <= max) {
          e.preventDefault();
          setAnswer(currentField.id, num);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    answers,
    currentField,
    form.isClosed,
    form.layoutMode,
    form.settings.welcomeScreen.enabled,
    goBack,
    handleStepNext,
    screen,
    setAnswer,
  ]);

  const answeredCount = visibleFields.filter((f) => {
    const v = mergedAnswers[f.id];
    return (
      v !== undefined &&
      v !== null &&
      v !== "" &&
      !(Array.isArray(v) && v.length === 0)
    );
  }).length;

  const progressPercent =
    visibleTotal === 0
      ? 100
      : form.layoutMode === "conversational"
        ? ((stepIndex + 1) / visibleTotal) * 100
        : (answeredCount / visibleTotal) * 100;

  const estimatedMinutes = Math.max(1, Math.ceil(questionCount * 0.4));

  const themedButtonStyle: React.CSSProperties = {
    backgroundColor: "var(--form-primary)",
    color: "var(--form-primary-fg)",
    borderRadius: "var(--form-radius)",
  };

  return (
    <div
      style={{
        ...themeStyle,
        backgroundColor: "var(--form-bg)",
        color: "var(--form-text)",
        fontFamily: "var(--form-body-font)",
      }}
      className={cn(
        "relative flex flex-col",
        embedded ? "min-h-full rounded-xl" : "min-h-screen"
      )}
    >
      {/* Preview Banner */}
      {form.isPreview && !embedded && (
        <div className="border-b border-amber-500/25 bg-amber-500/10 px-4 py-2 text-center text-xs font-medium text-amber-800 dark:text-amber-300">
          Draft preview mode — only you can see this form. Publish it in the
          builder to start collecting real responses.
        </div>
      )}

      {/* Top Progress Bar */}
      {form.settings.showProgressBar &&
        screen === "questions" &&
        !form.isClosed &&
        !alreadySubmitted &&
        !browserAlreadySubmitted && (
          <div className="sticky top-0 z-20 px-4 pt-3 sm:px-6">
            <div className="mx-auto flex max-w-2xl items-center gap-3">
              <Progress
                value={progressPercent}
                barColor="var(--form-primary)"
                className="h-1.5 bg-current/10"
              />
              {visibleTotal > 0 && (
                <span className="shrink-0 font-mono text-xs tabular-nums opacity-65">
                  {form.layoutMode === "conversational"
                    ? `${stepIndex + 1}/${visibleTotal}`
                    : `${answeredCount}/${visibleTotal} answered`}
                </span>
              )}
            </div>
          </div>
        )}

      {/* Cover Banner */}
      {form.theme.coverImageUrl && (
        <div className="h-36 w-full overflow-hidden border-b border-current/10 sm:h-48">
          <img
            src={form.theme.coverImageUrl}
            alt=""
            className="size-full object-cover"
          />
        </div>
      )}

      {/* Main Centered Container */}
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-10 sm:px-8 sm:py-14">
        {/* Brand Logo */}
        {form.theme.logoUrl && (
          <div className="mb-6">
            <img
              src={form.theme.logoUrl}
              alt={`${form.title} logo`}
              className="h-10 w-auto max-w-44 object-contain"
            />
          </div>
        )}

        {/* Closed State */}
        {form.isClosed && !form.isPreview ? (
          <div className="space-y-4">
            <div className="inline-flex size-11 items-center justify-center rounded-xl border border-current/15 opacity-80">
              <HugeiconsIcon icon={LockPasswordIcon} className="size-5" />
            </div>
            <h1
              style={{ fontFamily: "var(--form-heading-font)" }}
              className="text-3xl font-semibold tracking-tight"
            >
              {form.title}
            </h1>
            <p className="text-base opacity-75">
              This form is no longer accepting responses.
              {form.closesAt && (
                <span className="mt-1 block text-sm opacity-80">
                  Closed on {formatDateTime(form.closesAt)}.
                </span>
              )}
            </p>
          </div>
        ) : alreadySubmitted || browserAlreadySubmitted ? (
          /* Already Submitted State */
          <div className="space-y-5">
            <div className="inline-flex size-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-6" />
            </div>
            <div className="space-y-2">
              <h1
                style={{ fontFamily: "var(--form-heading-font)" }}
                className="text-3xl font-semibold tracking-tight"
              >
                You&apos;ve already responded
              </h1>
              <p className="text-base leading-relaxed opacity-75">
                {alreadySubmitted?.reason === "google_account" && respondent
                  ? `One submission per Google account is enabled. We recorded a response from ${respondent.email} on ${formatDateTime(alreadySubmitted.submittedAt)}.`
                  : "A response has already been recorded from this device or network."}
              </p>
            </div>
            {respondent && (
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await logout.mutateAsync();
                    onRefresh?.();
                  }}
                  className="rounded-lg border border-current/20 px-3.5 py-2 text-xs font-medium opacity-80 transition-opacity hover:opacity-100"
                >
                  Switch Google account
                </button>
              </div>
            )}
          </div>
        ) : screen === "thank_you" ? (
          /* Custom Thank You Screen */
          <div className="player-step-enter space-y-6">
            <div
              className="inline-flex size-12 items-center justify-center rounded-2xl"
              style={{
                backgroundColor:
                  "color-mix(in srgb, var(--form-primary) 14%, transparent)",
                color: "var(--form-primary)",
              }}
            >
              <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-6" />
            </div>
            <div className="space-y-2.5">
              <h1
                style={{ fontFamily: "var(--form-heading-font)" }}
                className="text-3xl font-semibold tracking-tight sm:text-4xl"
              >
                {(thankYouScreen ?? form.settings.thankYouScreen).title}
              </h1>
              <p className="text-base leading-relaxed opacity-75">
                {(thankYouScreen ?? form.settings.thankYouScreen).description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {(thankYouScreen ?? form.settings.thankYouScreen).redirectUrl && (
                <a
                  href={
                    (thankYouScreen ?? form.settings.thankYouScreen).redirectUrl
                  }
                  rel="noopener noreferrer"
                  style={themedButtonStyle}
                  className="inline-flex h-11 items-center gap-2 px-5 text-sm font-medium transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
                >
                  <span>
                    {(thankYouScreen ?? form.settings.thankYouScreen)
                      .redirectLabel || "Continue"}
                  </span>
                  <HugeiconsIcon icon={ArrowRight01Icon} className="size-4" />
                </a>
              )}

              {(form.isPreview ||
                embedded ||
                (!form.requireGoogleLogin &&
                  form.settings.publicLimitMode === "none")) && (
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    initForm(draftKey, form.settings.welcomeScreen.enabled);
                  }}
                  className="inline-flex h-11 items-center rounded-lg border border-current/20 px-4 text-sm font-medium opacity-80 transition-opacity hover:opacity-100"
                >
                  {form.isPreview || embedded
                    ? "Restart preview"
                    : "Submit another response"}
                </button>
              )}
            </div>
          </div>
        ) : screen === "welcome" ? (
          /* Welcome Screen (+ Google Login Gate when required) */
          <div className="player-step-enter space-y-7">
            <div className="space-y-3">
              <h1
                style={{ fontFamily: "var(--form-heading-font)" }}
                className="text-3xl font-semibold tracking-[-0.02em] sm:text-4xl"
              >
                {form.settings.welcomeScreen.title || form.title}
              </h1>
              {(form.settings.welcomeScreen.description || form.description) && (
                <p className="text-base leading-relaxed opacity-75">
                  {form.settings.welcomeScreen.description || form.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs opacity-70">
              <span className="inline-flex items-center gap-1.5">
                <HugeiconsIcon icon={Clock01Icon} className="size-3.5" />
                <span>
                  {questionCount} {questionCount === 1 ? "question" : "questions"}{" "}
                  · ~{estimatedMinutes} min
                </span>
              </span>
              {form.requireGoogleLogin && (
                <span className="inline-flex items-center gap-1.5">
                  <HugeiconsIcon icon={Shield01Icon} className="size-3.5" />
                  <span>Google sign-in required (1 response per account)</span>
                </span>
              )}
            </div>

            {/* Auto-fill identity badge if already authenticated */}
            {form.requireGoogleLogin && respondent && (
              <div
                style={{
                  borderRadius: "var(--form-radius)",
                  backgroundColor: "var(--form-surface)",
                }}
                className="flex items-center justify-between gap-3 border border-current/12 px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="opacity-65">Responding as</p>
                  <p className="truncate font-medium">
                    {respondent.name} ({respondent.email})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await logout.mutateAsync();
                    onRefresh?.();
                  }}
                  className="shrink-0 underline opacity-70 hover:opacity-100"
                >
                  Switch
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {form.requireGoogleLogin && !respondent && !embedded ? (
                <div className="space-y-3">
                  <GoogleSignInButton
                    redirectTo={`/f/${form.slug}`}
                    label="Sign in with Google & Start"
                    size="lg"
                  />
                  {authInfo?.devAuthEnabled && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await devLogin.mutateAsync({
                            email: "respondent@example.com",
                            name: "Demo Respondent",
                            role: "respondent",
                          });
                          onRefresh?.();
                        }}
                        className="text-xs underline opacity-75 hover:opacity-100"
                      >
                        Dev mode: Sign in as respondent@example.com
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      markStarted(currentField?.id);
                      startQuestions();
                    }}
                    style={themedButtonStyle}
                    className="inline-flex h-11 items-center gap-2 px-6 text-sm font-semibold shadow-sm transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.97]"
                  >
                    <span>
                      {form.settings.welcomeScreen.buttonText || "Start"}
                    </span>
                    <HugeiconsIcon icon={ArrowRight01Icon} className="size-4" />
                  </button>
                  <span className="hidden items-center gap-1 text-xs opacity-80 sm:inline-flex">
                    <span>press</span>
                    <Kbd className="bg-transparent text-current">Enter</Kbd>
                  </span>
                </>
              )}
            </div>
          </div>
        ) : form.layoutMode === "conversational" ? (
          /* Conversational Mode (1 question per screen) */
          visibleTotal === 0 ? (
            <p className="text-sm opacity-70">
              This form doesn&apos;t have any questions yet.
            </p>
          ) : (
            currentField && (
              <div
                key={currentField.id}
                className={cn(
                  "space-y-6",
                  direction === "forward"
                    ? "player-step-enter"
                    : "player-step-enter-back"
                )}
              >
                {form.requireGoogleLogin && respondent && (
                  <div className="inline-flex items-center gap-2 rounded-full border border-current/12 px-3 py-1 text-xs opacity-75">
                    <HugeiconsIcon icon={Shield01Icon} className="size-3.5" />
                    <span>{respondent.email}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium opacity-80">
                    <span className="font-mono tabular-nums">
                      {stepIndex + 1} / {visibleTotal}
                    </span>
                    {currentField.effectiveRequired && (
                      <span className="text-red-700">Wajib</span>
                    )}
                  </div>
                  <label
                    id={`label-${currentField.id}`}
                    htmlFor={`field-${currentField.id}`}
                    style={{ fontFamily: "var(--form-heading-font)" }}
                    className="block text-2xl font-semibold tracking-[-0.015em] sm:text-3xl"
                  >
                    {resolvePipedText(
                      currentField.label,
                      form.fields,
                      mergedAnswers
                    )}
                  </label>
                  {currentField.description && (
                    <p className="text-sm leading-relaxed opacity-75">
                      {resolvePipedText(
                        currentField.description,
                        form.fields,
                        mergedAnswers
                      )}
                    </p>
                  )}
                </div>

                <FieldRenderer
                  formId={form.id}
                  isPreview={form.isPreview || embedded}
                  field={currentField}
                  value={answers[currentField.id]}
                  error={errors[currentField.id]}
                  autoFocus={!embedded}
                  onChange={(val) => setAnswer(currentField.id, val)}
                  onSubmitShortcut={handleStepNext}
                />

                {errors[currentField.id] && (
                  <p
                    id={`error-${currentField.id}`}
                    role="alert"
                    className="text-sm font-medium text-destructive"
                  >
                    {errors[currentField.id]}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleStepNext}
                      style={themedButtonStyle}
                      className="inline-flex h-11 items-center gap-2 px-5 text-sm font-semibold shadow-sm transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-60"
                    >
                      <span>
                        {stepIndex >= visibleTotal - 1
                          ? submitting
                            ? "Submitting..."
                            : "Submit"
                          : "OK"}
                      </span>
                      <HugeiconsIcon
                        icon={ArrowRight01Icon}
                        className="size-4"
                      />
                    </button>
                    <span className="hidden items-center gap-1 text-xs opacity-80 sm:inline-flex">
                      <span>press</span>
                      <Kbd className="bg-transparent text-current">Enter</Kbd>
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => goBack(form.settings.welcomeScreen.enabled)}
                      disabled={
                        stepIndex === 0 && !form.settings.welcomeScreen.enabled
                      }
                      aria-label="Previous question"
                      className="flex size-9 items-center justify-center rounded-lg border border-current/15 opacity-75 transition-opacity hover:opacity-100 disabled:opacity-25"
                    >
                      <HugeiconsIcon icon={ArrowUp01Icon} className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleStepNext}
                      disabled={stepIndex >= visibleTotal - 1}
                      aria-label="Next question"
                      className="flex size-9 items-center justify-center rounded-lg border border-current/15 opacity-75 transition-opacity hover:opacity-100 disabled:opacity-25"
                    >
                      <HugeiconsIcon icon={ArrowDown01Icon} className="size-4" />
                    </button>
                  </div>
                </div>
              </div>
            )
          )
        ) : (
          /* Classic Mode (All questions on one clean page) */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmit();
            }}
            className="space-y-8"
          >
            <div className="space-y-2 border-b border-current/12 pb-6">
              <h1
                style={{ fontFamily: "var(--form-heading-font)" }}
                className="text-3xl font-semibold tracking-[-0.02em]"
              >
                {form.title}
              </h1>
              {form.description && (
                <p className="text-base leading-relaxed opacity-75">
                  {form.description}
                </p>
              )}
              {form.requireGoogleLogin && respondent && (
                <div className="inline-flex items-center gap-2 pt-2 text-xs opacity-75">
                  <HugeiconsIcon icon={Shield01Icon} className="size-3.5" />
                  <span>
                    Signed in as <strong>{respondent.email}</strong> (auto-filled)
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-7">
              {visibleFields.map((field, index) => (
                <div key={field.id} className="space-y-2.5">
                  <div className="space-y-1">
                    <label
                      id={`label-${field.id}`}
                      htmlFor={`field-${field.id}`}
                      className="block text-base font-semibold"
                    >
                      <span className="mr-2 font-mono text-xs opacity-50">
                        {index + 1}.
                      </span>
                      {resolvePipedText(field.label, form.fields, mergedAnswers)}
                      {field.effectiveRequired && (
                        <span className="ml-1 text-destructive">*</span>
                      )}
                    </label>
                    {field.description && (
                      <p className="text-xs leading-relaxed opacity-70">
                        {resolvePipedText(
                          field.description,
                          form.fields,
                          mergedAnswers
                        )}
                      </p>
                    )}
                  </div>

                  <FieldRenderer
                    formId={form.id}
                    isPreview={form.isPreview || embedded}
                    field={field}
                    value={answers[field.id]}
                    error={errors[field.id]}
                    onChange={(val) => setAnswer(field.id, val)}
                  />

                  {errors[field.id] && (
                    <p
                      id={`error-${field.id}`}
                      role="alert"
                      className="text-xs font-medium text-destructive"
                    >
                      {errors[field.id]}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                style={themedButtonStyle}
                className="inline-flex h-11 items-center gap-2 px-6 text-sm font-semibold shadow-sm transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.97] disabled:opacity-60"
              >
                <span>{submitting ? "Submitting..." : "Submit response"}</span>
                <HugeiconsIcon icon={ArrowRight01Icon} className="size-4" />
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Subtle Footer + Conversational Keyboard Hints */}
      {!embedded && (
        <footer className="flex flex-wrap items-center justify-center gap-4 px-4 py-4 text-center text-[11px] opacity-75">
          {form.layoutMode === "conversational" && screen === "questions" && (
            <span className="hidden items-center gap-2 sm:inline-flex">
              <span>Shortcuts:</span>
              <span className="font-mono">A–Z</span> pick
              <span>·</span>
              <span className="font-mono">1–9</span> rate
              <span>·</span>
              <span className="font-mono">Alt+↑/↓</span> navigate
              <span>·</span>
              <span className="font-mono">Enter</span> next
            </span>
          )}
          <span>Powered by EdgeForm</span>
        </footer>
      )}
    </div>
  );
}
