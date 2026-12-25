import { create } from "zustand";
import type {
  FieldType,
  FormDetail,
  FormField,
  FormSettings,
  FormTheme,
} from "@/shared/schemas/form.schema";
import { createDefaultField } from "../components/field-type-meta";

export type SelectedNode = "welcome" | "thank_you" | string;
export type InspectorTab = "field" | "design" | "settings" | "logic";

const MAX_HISTORY = 30;

interface BuilderSnapshot {
  form: FormDetail;
  metaDirty: boolean;
  fieldsDirty: boolean;
}

interface BuilderState {
  form: FormDetail | null;
  selectedNode: SelectedNode;
  inspectorTab: InspectorTab;
  previewMode: boolean;
  previewDevice: "desktop" | "mobile";
  metaDirty: boolean;
  fieldsDirty: boolean;
  lastSavedAt: number | null;
  past: BuilderSnapshot[];
  future: BuilderSnapshot[];

  hydrate: (form: FormDetail) => void;
  selectNode: (node: SelectedNode) => void;
  setInspectorTab: (tab: InspectorTab) => void;
  setPreviewMode: (enabled: boolean) => void;
  setPreviewDevice: (device: "desktop" | "mobile") => void;

  updateMeta: (
    patch: Partial<
      Pick<
        FormDetail,
        | "title"
        | "description"
        | "slug"
        | "layoutMode"
        | "requireGoogleLogin"
        | "status"
        | "closesAt"
      >
    >
  ) => void;
  updateTheme: (patch: Partial<FormTheme>) => void;
  updateSettings: (patch: Partial<FormSettings>) => void;

  addField: (type: FieldType) => void;
  updateField: (fieldId: string, patch: Partial<FormField>) => void;
  /** Replaces the whole question list, used when applying an AI draft. */
  replaceFields: (fields: FormField[]) => void;
  duplicateField: (fieldId: string) => void;
  removeField: (fieldId: string) => { field: FormField; index: number } | null;
  restoreField: (field: FormField, index: number) => void;
  moveField: (fieldId: string, direction: "up" | "down") => void;
  reorderFields: (fromIndex: number, toIndex: number) => void;

  undo: () => void;
  redo: () => void;

  markSaved: (updatedForm: FormDetail, submitted: FormDetail) => void;
  reset: () => void;
}

function pushPast(state: BuilderState): BuilderSnapshot[] {
  if (!state.form) return state.past;
  const snap: BuilderSnapshot = {
    form: structuredClone(state.form),
    metaDirty: state.metaDirty,
    fieldsDirty: state.fieldsDirty,
  };
  return [...state.past.slice(-(MAX_HISTORY - 1)), snap];
}

export const useBuilderStore = create<BuilderState>((set) => ({
  form: null,
  selectedNode: "welcome",
  inspectorTab: "field",
  previewMode: false,
  previewDevice: "desktop",
  metaDirty: false,
  fieldsDirty: false,
  lastSavedAt: null,
  past: [],
  future: [],

  hydrate: (form) =>
    set((state) => {
      const sameForm = state.form?.id === form.id;
      const firstFieldId = form.fields[0]?.id ?? "welcome";
      const validSelection =
        sameForm &&
        (state.selectedNode === "welcome" ||
          state.selectedNode === "thank_you" ||
          form.fields.some((f) => f.id === state.selectedNode));

      return {
        form,
        selectedNode: validSelection ? state.selectedNode : firstFieldId,
        metaDirty: false,
        fieldsDirty: false,
        lastSavedAt: form.updatedAt,
        past: sameForm ? state.past : [],
        future: sameForm ? state.future : [],
      };
    }),

  selectNode: (node) =>
    set((state) => ({
      selectedNode: node,
      inspectorTab:
        node === "welcome" || node === "thank_you"
          ? state.inspectorTab === "field"
            ? "design"
            : state.inspectorTab
          : "field",
    })),

  setInspectorTab: (inspectorTab) => set({ inspectorTab }),
  setPreviewMode: (previewMode) => set({ previewMode }),
  setPreviewDevice: (previewDevice) => set({ previewDevice }),

  updateMeta: (patch) =>
    set((state) => {
      if (!state.form) return state;
      return {
        past: pushPast(state),
        future: [],
        form: { ...state.form, ...patch },
        metaDirty: true,
      };
    }),

  updateTheme: (patch) =>
    set((state) => {
      if (!state.form) return state;
      return {
        past: pushPast(state),
        future: [],
        form: {
          ...state.form,
          theme: { ...state.form.theme, ...patch },
        },
        metaDirty: true,
      };
    }),

  updateSettings: (patch) =>
    set((state) => {
      if (!state.form) return state;
      return {
        past: pushPast(state),
        future: [],
        form: {
          ...state.form,
          settings: {
            ...state.form.settings,
            ...patch,
            welcomeScreen: patch.welcomeScreen
              ? { ...state.form.settings.welcomeScreen, ...patch.welcomeScreen }
              : state.form.settings.welcomeScreen,
            thankYouScreen: patch.thankYouScreen
              ? {
                  ...state.form.settings.thankYouScreen,
                  ...patch.thankYouScreen,
                }
              : state.form.settings.thankYouScreen,
          },
        },
        metaDirty: true,
      };
    }),

  addField: (type) =>
    set((state) => {
      if (!state.form) return state;
      const created = createDefaultField(type, state.form.fields.length);
      return {
        past: pushPast(state),
        future: [],
        form: {
          ...state.form,
          fields: [...state.form.fields, created],
        },
        selectedNode: created.id,
        inspectorTab: "field",
        fieldsDirty: true,
      };
    }),

  updateField: (fieldId, patch) =>
    set((state) => {
      if (!state.form) return state;
      return {
        past: pushPast(state),
        future: [],
        form: {
          ...state.form,
          fields: state.form.fields.map((field) =>
            field.id === fieldId ? { ...field, ...patch } : field
          ),
        },
        fieldsDirty: true,
      };
    }),

  replaceFields: (fields) =>
    set((state) => {
      if (!state.form) return state;
      const normalized = fields.map((field, index) => ({
        ...field,
        id: field.id || crypto.randomUUID(),
        position: index,
      }));
      return {
        past: pushPast(state),
        future: [],
        form: {
          ...state.form,
          fields: normalized,
        },
        selectedNode: normalized[0]?.id ?? "welcome",
        inspectorTab: "field",
        fieldsDirty: true,
      };
    }),

  duplicateField: (fieldId) =>
    set((state) => {
      if (!state.form) return state;
      const index = state.form.fields.findIndex((f) => f.id === fieldId);
      if (index === -1) return state;
      const source = state.form.fields[index]!;
      const clone: FormField = {
        ...source,
        id: crypto.randomUUID(),
        label: `${source.label} (Copy)`,
        options: {
          ...source.options,
          choices: source.options.choices?.map((c) => ({
            id: crypto.randomUUID(),
            label: c.label,
          })),
          rating: source.options.rating
            ? { ...source.options.rating }
            : undefined,
        },
        validation: { ...source.validation },
      };
      const next = [...state.form.fields];
      next.splice(index + 1, 0, clone);
      return {
        past: pushPast(state),
        future: [],
        form: {
          ...state.form,
          fields: next.map((f, idx) => ({ ...f, position: idx })),
        },
        selectedNode: clone.id,
        inspectorTab: "field",
        fieldsDirty: true,
      };
    }),

  removeField: (fieldId) => {
    let removed: { field: FormField; index: number } | null = null;
    set((state) => {
      if (!state.form) return state;
      const index = state.form.fields.findIndex((f) => f.id === fieldId);
      if (index === -1) return state;
      removed = { field: state.form.fields[index]!, index };
      const next = state.form.fields
        .filter((f) => f.id !== fieldId)
        .map((f, idx) => ({ ...f, position: idx }));
      const nextSelected =
        state.selectedNode === fieldId
          ? next[Math.max(0, index - 1)]?.id ?? "welcome"
          : state.selectedNode;

      return {
        past: pushPast(state),
        future: [],
        form: { ...state.form, fields: next },
        selectedNode: nextSelected,
        fieldsDirty: true,
      };
    });
    return removed;
  },

  restoreField: (field, index) =>
    set((state) => {
      if (!state.form) return state;
      const next = [...state.form.fields];
      const insertAt = Math.min(Math.max(0, index), next.length);
      next.splice(insertAt, 0, field);
      return {
        past: pushPast(state),
        future: [],
        form: {
          ...state.form,
          fields: next.map((f, idx) => ({ ...f, position: idx })),
        },
        selectedNode: field.id,
        inspectorTab: "field",
        fieldsDirty: true,
      };
    }),

  moveField: (fieldId, direction) =>
    set((state) => {
      if (!state.form) return state;
      const index = state.form.fields.findIndex((f) => f.id === fieldId);
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (
        index === -1 ||
        targetIndex < 0 ||
        targetIndex >= state.form.fields.length
      ) {
        return state;
      }
      const next = [...state.form.fields];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved!);
      return {
        past: pushPast(state),
        future: [],
        form: {
          ...state.form,
          fields: next.map((f, idx) => ({ ...f, position: idx })),
        },
        fieldsDirty: true,
      };
    }),

  reorderFields: (fromIndex, toIndex) =>
    set((state) => {
      if (!state.form) return state;
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= state.form.fields.length ||
        toIndex >= state.form.fields.length
      ) {
        return state;
      }
      const next = [...state.form.fields];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved!);
      return {
        past: pushPast(state),
        future: [],
        form: {
          ...state.form,
          fields: next.map((f, idx) => ({ ...f, position: idx })),
        },
        fieldsDirty: true,
      };
    }),

  undo: () =>
    set((state) => {
      if (!state.form || state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1]!;
      const nextFuture: BuilderSnapshot = {
        form: structuredClone(state.form),
        metaDirty: state.metaDirty,
        fieldsDirty: state.fieldsDirty,
      };
      return {
        form: { ...previous.form, updatedAt: state.form.updatedAt },
        metaDirty: true,
        fieldsDirty: true,
        past: state.past.slice(0, -1),
        future: [nextFuture, ...state.future].slice(0, MAX_HISTORY),
      };
    }),

  redo: () =>
    set((state) => {
      if (!state.form || state.future.length === 0) return state;
      const nextSnap = state.future[0]!;
      const prevSnap: BuilderSnapshot = {
        form: structuredClone(state.form),
        metaDirty: state.metaDirty,
        fieldsDirty: state.fieldsDirty,
      };
      return {
        form: { ...nextSnap.form, updatedAt: state.form.updatedAt },
        metaDirty: true,
        fieldsDirty: true,
        past: [...state.past, prevSnap].slice(-MAX_HISTORY),
        future: state.future.slice(1),
      };
    }),

  markSaved: (updatedForm, submitted) =>
    set((state) => {
      if (!state.form || state.form.id !== updatedForm.id) return state;
      if (state.form !== submitted) {
        // The user continued editing while this request was in flight.
        return { form: { ...state.form, updatedAt: updatedForm.updatedAt } };
      }
      return { form: updatedForm, metaDirty: false, fieldsDirty: false, lastSavedAt: Date.now() };
    }),

  reset: () =>
    set({
      form: null,
      selectedNode: "welcome",
      inspectorTab: "field",
      previewMode: false,
      previewDevice: "desktop",
      metaDirty: false,
      fieldsDirty: false,
      lastSavedAt: null,
      past: [],
      future: [],
    }),
}));
