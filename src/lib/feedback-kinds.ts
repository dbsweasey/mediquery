// Shared by the feedback dialog (client) and the feedback API (server).
// No server imports here: this file ends up in the browser bundle.

export const FEEDBACK_KINDS = ['bug', 'idea', 'other'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_LABELS: Record<FeedbackKind, string> = {
  bug: 'Bug report',
  idea: 'Feature request',
  other: 'General feedback',
};

export const FEEDBACK_MAX_LENGTH = 5000;
