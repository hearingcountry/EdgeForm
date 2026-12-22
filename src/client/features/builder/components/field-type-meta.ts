import {
  AlignLeftIcon,
  Calendar03Icon,
  CheckmarkSquare02Icon,
  CircleIcon,
  HashtagIcon,
  Menu01Icon,
  PaperclipIcon,
  StarIcon,
  TextIcon,
  ToggleLeftIcon,
} from "@hugeicons/core-free-icons";
import type { FieldType, FormField } from "@/shared/schemas/form.schema";

export interface FieldTypeDefinition {
  type: FieldType;
  label: string;
  shortLabel: string;
  description: string;
  icon: typeof TextIcon;
}

export const FIELD_TYPE_LIST: FieldTypeDefinition[] = [
  {
    type: "short_text",
    label: "Short Text",
    shortLabel: "Short",
    description: "Single-line text, email, or URL",
    icon: TextIcon,
  },
  {
    type: "long_text",
    label: "Long Text",
    shortLabel: "Paragraph",
    description: "Multi-line open-ended answer",
    icon: AlignLeftIcon,
  },
  {
    type: "single_choice",
    label: "Single Choice",
    shortLabel: "Choice",
    description: "Pick one option with keyboard shortcuts",
    icon: CircleIcon,
  },
  {
    type: "multiple_choice",
    label: "Checkboxes",
    shortLabel: "Multi",
    description: "Select one or more options",
    icon: CheckmarkSquare02Icon,
  },
  {
    type: "dropdown",
    label: "Dropdown",
    shortLabel: "Dropdown",
    description: "Compact searchable selection list",
    icon: Menu01Icon,
  },
  {
    type: "rating",
    label: "Linear Rating",
    shortLabel: "Rating",
    description: "Numeric scale (1–5 up to 1–10)",
    icon: StarIcon,
  },
  {
    type: "date",
    label: "Date",
    shortLabel: "Date",
    description: "Calendar date input",
    icon: Calendar03Icon,
  },
  {
    type: "number",
    label: "Number",
    shortLabel: "Number",
    description: "Numeric value with optional min/max",
    icon: HashtagIcon,
  },
  {
    type: "nps",
    label: "NPS Score",
    shortLabel: "NPS",
    description: "0–10 recommendation score",
    icon: StarIcon,
  },
  {
    type: "ranking",
    label: "Ranking",
    shortLabel: "Rank",
    description: "Order options from best to worst",
    icon: ToggleLeftIcon,
  },
  {
    type: "matrix",
    label: "Matrix",
    shortLabel: "Matrix",
    description: "Rate several items on the same scale",
    icon: Menu01Icon,
  },
  {
    type: "file_upload",
    label: "File Upload",
    shortLabel: "File",
    description: "Attach a file to the response",
    icon: PaperclipIcon,
  },
];

export const FIELD_TYPE_MAP = Object.fromEntries(
  FIELD_TYPE_LIST.map((def) => [def.type, def])
) as Record<FieldType, FieldTypeDefinition>;

export function createDefaultField(
  type: FieldType,
  position: number
): FormField {
  const base: FormField = {
    id: crypto.randomUUID(),
    position,
    type,
    label: "",
    description: "",
    placeholder: "",
    options: {},
    validation: { format: "none" },
    isRequired: false,
    logic: { action: "show", conditions: [] },
    pipeFrom: null,
  };

  switch (type) {
    case "short_text":
      return {
        ...base,
        label: "Untitled short text question",
        placeholder: "Type your answer here...",
      };
    case "long_text":
      return {
        ...base,
        label: "Share more details",
        placeholder: "Write your response...",
      };
    case "single_choice":
      return {
        ...base,
        label: "Choose one option",
        options: {
          choices: [
            { id: crypto.randomUUID(), label: "Option A" },
            { id: crypto.randomUUID(), label: "Option B" },
            { id: crypto.randomUUID(), label: "Option C" },
          ],
        },
      };
    case "multiple_choice":
      return {
        ...base,
        label: "Select all that apply",
        options: {
          choices: [
            { id: crypto.randomUUID(), label: "Choice 1" },
            { id: crypto.randomUUID(), label: "Choice 2" },
            { id: crypto.randomUUID(), label: "Choice 3" },
          ],
        },
      };
    case "dropdown":
      return {
        ...base,
        label: "Select from list",
        placeholder: "Choose an option",
        options: {
          choices: [
            { id: crypto.randomUUID(), label: "Option 1" },
            { id: crypto.randomUUID(), label: "Option 2" },
          ],
        },
      };
    case "rating":
      return {
        ...base,
        label: "How would you rate your experience?",
        options: {
          rating: {
            min: 1,
            max: 5,
            minLabel: "Poor",
            maxLabel: "Excellent",
          },
        },
      };
    case "date":
      return {
        ...base,
        label: "Select a date",
      };
    case "number":
      return {
        ...base,
        label: "Enter a number",
        placeholder: "0",
      };
    case "file_upload":
      return {
        ...base,
        label: "Upload a file",
        description: "Accepted files are attached to the response.",
        options: {
          file: {
            accept: "image/*,application/pdf",
            maxSizeMb: 5,
          },
        },
      };
    case "nps":
      return {
        ...base,
        label: "How likely are you to recommend us?",
        options: {
          nps: {
            min: 0,
            max: 10,
            lowLabel: "Not likely",
            highLabel: "Very likely",
          },
        },
      };
    case "ranking":
      return {
        ...base,
        label: "Rank these options",
        options: {
          choices: [
            { id: crypto.randomUUID(), label: "Option A" },
            { id: crypto.randomUUID(), label: "Option B" },
            { id: crypto.randomUUID(), label: "Option C" },
          ],
        },
      };
    case "matrix":
      return {
        ...base,
        label: "Rate each item",
        options: {
          matrix: {
            rows: [
              { id: crypto.randomUUID(), label: "Row 1" },
              { id: crypto.randomUUID(), label: "Row 2" },
            ],
            columns: [
              { id: crypto.randomUUID(), label: "Poor" },
              { id: crypto.randomUUID(), label: "Good" },
              { id: crypto.randomUUID(), label: "Excellent" },
            ],
          },
        },
      };
  }
}
