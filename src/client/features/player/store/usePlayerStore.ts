import { create } from "zustand";
import type { AnswerValue, FormSettings } from "@/shared/types";

export type PlayerScreen = "welcome" | "questions" | "thank_you";

interface PlayerState {
  formSlug: string | null;
  screen: PlayerScreen;
  stepIndex: number;
  direction: "forward" | "backward";
  answers: Record<string, AnswerValue>;
  errors: Record<string, string>;
  thankYouScreen: FormSettings["thankYouScreen"] | null;

  initForm: (slug: string, showWelcome: boolean) => void;
  startQuestions: () => void;
  setAnswer: (fieldId: string, value: AnswerValue) => void;
  setFieldError: (fieldId: string, error: string | null) => void;
  setErrors: (errors: Record<string, string>) => void;
  goNext: (totalFields: number) => void;
  goBack: (hasWelcome: boolean) => void;
  jumpToStep: (index: number) => void;
  /** Clamps the current step when conditional logic hides the active question. */
  syncStep: (maxIndex: number) => void;
  completeSubmission: (thankYouScreen: FormSettings["thankYouScreen"]) => void;
  reset: () => void;
}

function draftStorageKey(slug: string): string {
  return `edgeform_draft_${slug}`;
}

function loadDraftFromSession(
  slug: string
): { answers: Record<string, AnswerValue>; stepIndex: number } | null {
  try {
    const raw = sessionStorage.getItem(draftStorageKey(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      answers?: Record<string, AnswerValue>;
      stepIndex?: number;
    };
    if (parsed && typeof parsed === "object" && parsed.answers) {
      return {
        answers: parsed.answers,
        stepIndex: typeof parsed.stepIndex === "number" ? parsed.stepIndex : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function saveDraftToSession(
  slug: string | null,
  answers: Record<string, AnswerValue>,
  stepIndex: number
): void {
  if (!slug) return;
  try {
    sessionStorage.setItem(
      draftStorageKey(slug),
      JSON.stringify({ answers, stepIndex })
    );
  } catch {
    // ignore storage quota errors
  }
}

function clearDraftFromSession(slug: string | null): void {
  if (!slug) return;
  try {
    sessionStorage.removeItem(draftStorageKey(slug));
  } catch {
    // ignore
  }
}

export const usePlayerStore = create<PlayerState>((set) => ({
  formSlug: null,
  screen: "welcome",
  stepIndex: 0,
  direction: "forward",
  answers: {},
  errors: {},
  thankYouScreen: null,

  initForm: (slug, showWelcome) =>
    set((state) => {
      if (state.formSlug === slug) return state;
      const saved = loadDraftFromSession(slug);
      const hasSavedAnswers =
        saved !== null && Object.keys(saved.answers).length > 0;
      return {
        formSlug: slug,
        screen: hasSavedAnswers ? "questions" : showWelcome ? "welcome" : "questions",
        stepIndex: saved?.stepIndex ?? 0,
        direction: "forward",
        answers: saved?.answers ?? {},
        errors: {},
        thankYouScreen: null,
      };
    }),

  startQuestions: () =>
    set({ screen: "questions", stepIndex: 0, direction: "forward" }),

  setAnswer: (fieldId, value) =>
    set((state) => {
      const nextErrors = { ...state.errors };
      delete nextErrors[fieldId];
      const nextAnswers = { ...state.answers, [fieldId]: value };
      saveDraftToSession(state.formSlug, nextAnswers, state.stepIndex);
      return {
        answers: nextAnswers,
        errors: nextErrors,
      };
    }),

  setFieldError: (fieldId, error) =>
    set((state) => {
      const nextErrors = { ...state.errors };
      if (error) nextErrors[fieldId] = error;
      else delete nextErrors[fieldId];
      return { errors: nextErrors };
    }),

  setErrors: (errors) => set({ errors }),

  goNext: (totalFields) =>
    set((state) => {
      const nextStep = Math.min(totalFields - 1, state.stepIndex + 1);
      saveDraftToSession(state.formSlug, state.answers, nextStep);
      return {
        direction: "forward",
        stepIndex: nextStep,
      };
    }),

  goBack: (hasWelcome) =>
    set((state) => {
      if (state.stepIndex === 0) {
        return hasWelcome
          ? { screen: "welcome", direction: "backward" }
          : state;
      }
      const prevStep = Math.max(0, state.stepIndex - 1);
      saveDraftToSession(state.formSlug, state.answers, prevStep);
      return {
        direction: "backward",
        stepIndex: prevStep,
      };
    }),

  jumpToStep: (index) =>
    set((state) => {
      const nextStep = Math.max(0, index);
      saveDraftToSession(state.formSlug, state.answers, nextStep);
      return {
        screen: "questions",
        direction: index >= state.stepIndex ? "forward" : "backward",
        stepIndex: nextStep,
      };
    }),

  syncStep: (maxIndex) =>
    set((state) => {
      if (state.stepIndex <= maxIndex) return state;
      const nextStep = Math.max(0, maxIndex);
      saveDraftToSession(state.formSlug, state.answers, nextStep);
      return { stepIndex: nextStep };
    }),

  completeSubmission: (thankYouScreen) =>
    set((state) => {
      clearDraftFromSession(state.formSlug);
      return {
        screen: "thank_you",
        direction: "forward",
        thankYouScreen,
        errors: {},
      };
    }),

  reset: () =>
    set((state) => {
      clearDraftFromSession(state.formSlug);
      return {
        formSlug: null,
        screen: "welcome",
        stepIndex: 0,
        direction: "forward",
        answers: {},
        errors: {},
        thankYouScreen: null,
      };
    }),
}));
