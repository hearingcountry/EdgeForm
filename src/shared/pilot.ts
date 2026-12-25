// Pilot safeguards, not billing counters. Only applied in hosted mode.
export const PILOT = {
  formsPerCreator: 25,
  responsesPerForm: 1000,
  fileBytesPerForm: 25 * 1024 * 1024,
} as const;
