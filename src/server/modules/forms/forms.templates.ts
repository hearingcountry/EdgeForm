import type {
  FormField,
  FormSettings,
  FormTheme,
  StarterTemplate,
} from "@/shared/schemas/form.schema";
import {
  DEFAULT_FORM_SETTINGS,
  DEFAULT_FORM_THEME,
} from "@/shared/schemas/form.schema";

export interface StarterFormBlueprint {
  description: string;
  layoutMode: "conversational" | "classic";
  requireGoogleLogin: boolean;
  theme: FormTheme;
  settings: FormSettings;
  /**
   * Blueprint fields may omit `logic` and `pipeFrom`; the service fills in the
   * defaults when the form is created.
   */
  fields: Array<
    Omit<FormField, "id" | "position" | "logic" | "pipeFrom"> &
      Partial<Pick<FormField, "logic" | "pipeFrom">>
  >;
}

export function getStarterBlueprint(
  template: StarterTemplate,
  title: string
): StarterFormBlueprint {
  switch (template) {
    case "event_registration":
      return {
        description: "Reserve your seat in under a minute.",
        layoutMode: "conversational",
        requireGoogleLogin: true,
        theme: {
          ...DEFAULT_FORM_THEME,
          primaryColor: "#2563eb",
          backgroundColor: "#ffffff",
          surfaceColor: "#f8fafc",
          textColor: "#0f172a",
          fontPairing: "geometric",
        },
        settings: {
          ...DEFAULT_FORM_SETTINGS,
          welcomeScreen: {
            enabled: true,
            title,
            description:
              "Sign in with your Google account so each attendee gets one confirmed registration slot.",
            buttonText: "Register now",
          },
          thankYouScreen: {
            title: "You're registered!",
            description:
              "We've saved your seat and linked it to your Google email.",
            redirectUrl: "",
            redirectLabel: "Back to event page",
          },
        },
        fields: [
          {
            type: "short_text",
            label: "What organization or team are you joining from?",
            description: "Company, community, or university name.",
            placeholder: "e.g. Acme Studio",
            options: {},
            validation: { format: "none", maxLength: 120 },
            isRequired: true,
          },
          {
            type: "single_choice",
            label: "Which session track interests you most?",
            description: "Helps us prepare seating and materials.",
            placeholder: "",
            options: {
              choices: [
                { id: crypto.randomUUID(), label: "Product & UX Design" },
                { id: crypto.randomUUID(), label: "Edge & Full-Stack Engineering" },
                { id: crypto.randomUUID(), label: "Indie & Open-Source Growth" },
              ],
            },
            validation: { format: "none" },
            isRequired: true,
          },
          {
            type: "multiple_choice",
            label: "Dietary or accessibility preferences",
            description: "Select all that apply.",
            placeholder: "",
            options: {
              choices: [
                { id: crypto.randomUUID(), label: "No special requirements" },
                { id: crypto.randomUUID(), label: "Vegetarian / Vegan" },
                { id: crypto.randomUUID(), label: "Halal" },
                { id: crypto.randomUUID(), label: "Wheelchair accessible seating" },
              ],
            },
            validation: { format: "none" },
            isRequired: false,
          },
          {
            type: "long_text",
            label: "Any questions you'd like the speakers to cover?",
            description: "Optional — share a topic or challenge.",
            placeholder: "Type your question here...",
            options: {},
            validation: { format: "none", maxLength: 1000 },
            isRequired: false,
          },
        ],
      };

    case "customer_feedback":
      return {
        description: "Tell us what works well and what we should improve next.",
        layoutMode: "conversational",
        requireGoogleLogin: false,
        theme: {
          ...DEFAULT_FORM_THEME,
          primaryColor: "#0f766e",
          backgroundColor: "#fafaf9",
          surfaceColor: "#f5f5f4",
          textColor: "#1c1917",
          fontPairing: "editorial",
        },
        settings: {
          ...DEFAULT_FORM_SETTINGS,
          welcomeScreen: {
            enabled: true,
            title,
            description:
              "Takes about 45 seconds. Every piece of feedback goes straight to the product team.",
            buttonText: "Share feedback",
          },
          thankYouScreen: {
            title: "Thank you for helping us improve!",
            description: "Your feedback has been recorded.",
            redirectUrl: "",
            redirectLabel: "Continue",
          },
        },
        fields: [
          {
            type: "rating",
            label: "How satisfied are you with your experience so far?",
            description: "1 = Very dissatisfied, 5 = Delighted",
            placeholder: "",
            options: {
              rating: {
                min: 1,
                max: 5,
                minLabel: "Needs work",
                maxLabel: "Love it",
              },
            },
            validation: { format: "none" },
            isRequired: true,
          },
          {
            type: "dropdown",
            label: "How often do you use the product?",
            description: "",
            placeholder: "Select frequency",
            options: {
              choices: [
                { id: crypto.randomUUID(), label: "Every day" },
                { id: crypto.randomUUID(), label: "A few times a week" },
                { id: crypto.randomUUID(), label: "Monthly" },
                { id: crypto.randomUUID(), label: "First time trying it" },
              ],
            },
            validation: { format: "none" },
            isRequired: true,
          },
          {
            type: "long_text",
            label: "What is the #1 thing we could improve for you?",
            description: "Be as candid as you like.",
            placeholder: "Share your thoughts...",
            options: {},
            validation: { format: "none", maxLength: 1500 },
            isRequired: false,
          },
        ],
      };

    case "blank":
    default:
      return {
        description: "",
        layoutMode: "conversational",
        requireGoogleLogin: false,
        theme: { ...DEFAULT_FORM_THEME },
        settings: {
          ...DEFAULT_FORM_SETTINGS,
          welcomeScreen: {
            ...DEFAULT_FORM_SETTINGS.welcomeScreen,
            title,
          },
        },
        fields: [
          {
            type: "short_text",
            label: "What is your name?",
            description: "",
            placeholder: "Type your answer here...",
            options: {},
            validation: { format: "none", maxLength: 160 },
            isRequired: true,
          },
        ],
      };
  }
}
