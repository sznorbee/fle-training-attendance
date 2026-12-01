import type { MarkStatus } from "@/db/schema";
import type { IsoDate } from "@/lib/dates";

export type ReportMark = { athleteId: number; day: IsoDate; status: MarkStatus; note: string | null };

export type Counts = {
  /** Present, including with a lesson. */
  attended: number;
  lessons: number;
  absent: number;
  /** Competition, injury, … */
  other: number;
};

export const EMPTY_COUNTS: Counts = { attended: 0, lessons: 0, absent: 0, other: 0 };

export function countMarks(marks: Iterable<Pick<ReportMark, "status">>): Counts {
  const counts = { ...EMPTY_COUNTS };
  for (const { status } of marks) {
    if (status === "present") counts.attended++;
    else if (status === "lesson") {
      counts.attended++;
      counts.lessons++;
    } else if (status === "absent") counts.absent++;
    else if (status === "other") counts.other++;
  }
  return counts;
}

export const recordedCount = (counts: Counts) => counts.attended + counts.absent + counts.other;

/** Attended ÷ (attended + absent); "other" and unrecorded days are left out. */
export function attendanceRate(counts: Counts): number | null {
  const base = counts.attended + counts.absent;
  return base === 0 ? null : counts.attended / base;
}

/** Days on which at least one of the marks was recorded, in order. */
export function trainingDays(marks: Iterable<Pick<ReportMark, "day" | "status">>): IsoDate[] {
  const days = new Set<IsoDate>();
  for (const mark of marks) if (mark.status !== "cleared") days.add(mark.day);
  return [...days].sort();
}

export type GroupSummary = {
  days: IsoDate[];
  /** Training days on which every athlete of the group has a mark. */
  fullyRecordedDays: number;
  totals: Counts;
  perAthlete: Map<number, Counts & { notRecorded: number }>;
  /** Athletes attending each training day. */
  attendedPerDay: Map<IsoDate, number>;
  /** Share of athlete-training days that have a mark (0–1), or null without training days. */
  recordedShare: number | null;
};

/** Everything a report needs about one group of athletes over a period. */
export function summarizeGroup(athleteIds: number[], marks: ReportMark[]): GroupSummary {
  const ids = new Set(athleteIds);
  const relevant = marks.filter((mark) => ids.has(mark.athleteId) && mark.status !== "cleared");
  const days = trainingDays(relevant);
  const byAthlete = Map.groupBy(relevant, (mark) => mark.athleteId);
  const byDay = Map.groupBy(relevant, (mark) => mark.day);

  const perAthlete = new Map(
    athleteIds.map((id) => {
      const counts = countMarks(byAthlete.get(id) ?? []);
      return [id, { ...counts, notRecorded: days.length - recordedCount(counts) }];
    }),
  );
  const attendedPerDay = new Map(days.map((day) => [day, countMarks(byDay.get(day) ?? []).attended]));
  const fullyRecordedDays = days.filter((day) => new Set(byDay.get(day)!.map((m) => m.athleteId)).size >= ids.size).length;
  const possible = days.length * ids.size;

  return {
    days,
    fullyRecordedDays,
    totals: countMarks(relevant),
    perAthlete,
    attendedPerDay,
    recordedShare: possible === 0 ? null : relevant.length / possible,
  };
}

/** Rates below these are highlighted in the reports. */
export const LOW_ATTENDANCE_RATE = 0.6;
export const LOW_RECORDED_SHARE = 0.7;
