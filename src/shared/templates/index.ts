import { portableDocumentSchema, type PortableDocument } from "../schemas/portable.schema";
import customerFeedback from "./customer-feedback.json";
import eventRsvp from "./event-rsvp.json";
import leadIntake from "./lead-intake.json";

/** Bundled starter designs in format version 1. Parsing here fails fast if a template drifts. */
export const BUNDLED_TEMPLATES: ReadonlyMap<string, PortableDocument> = new Map([
  ["event-rsvp", portableDocumentSchema.parse(eventRsvp)],
  ["customer-feedback", portableDocumentSchema.parse(customerFeedback)],
  ["lead-intake", portableDocumentSchema.parse(leadIntake)],
]);
