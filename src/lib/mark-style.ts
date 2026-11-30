import type { MarkStatus } from "@/db/schema";

export type RecordableStatus = Exclude<MarkStatus, "cleared">;

/**
 * How each mark is presented; `symbol` is what the spreadsheet cell contains.
 * Present/lesson are blue/navy and absent is orange, so they stay apart for
 * colour-blind readers and differ in lightness as well as hue.
 */
export const MARK_STYLE: Record<RecordableStatus, { label: string; symbol: string; className: string }> = {
  absent: { label: "Absent", symbol: "0", className: "bg-absent-soft text-absent-soft-foreground border-absent-strong" },
  present: { label: "Present", symbol: "1", className: "bg-present-soft text-present-soft-foreground border-present-border" },
  lesson: { label: "Lesson", symbol: "2", className: "bg-foreground text-background border-foreground" },
  other: { label: "Other", symbol: "✱", className: "bg-other-soft text-other-soft-foreground border-other-border" },
};

/** Quick reasons offered for an "other" mark; anything else can be typed. */
export const OTHER_REASONS = ["Competition", "Injured", "Sick", "Excused"] as const;
