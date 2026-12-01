import { describe, expect, it } from "vitest";
import { attendanceRate, countMarks, summarizeGroup, type ReportMark } from "./compute";
import { initialPreset, parsePeriod, periodPresets } from "./period";

const mark = (athleteId: number, day: string, status: ReportMark["status"]): ReportMark => ({
  athleteId,
  day,
  status,
  note: null,
});

describe("parsePeriod", () => {
  it("covers whole months", () => {
    expect(parsePeriod("2026-11", "2026-11", 2026)).toMatchObject({
      first: "2026-11-01",
      last: "2026-11-30",
      label: "November 2026",
    });
    expect(parsePeriod("2026-09", "2026-11", 2026)?.label).toBe("September – November 2026");
    expect(parsePeriod("2026-12", "2027-02", 2026)).toMatchObject({
      first: "2026-12-01",
      last: "2027-02-28",
      label: "December 2026 – February 2027",
    });
  });

  it("refuses ranges outside the season or backwards", () => {
    expect(parsePeriod("2026-11", "2026-10", 2026)).toBeNull();
    expect(parsePeriod("2026-08", "2026-09", 2026)).toBeNull();
    expect(parsePeriod("2027-08", "2027-08", 2026)).toBeNull();
  });
});

describe("periodPresets", () => {
  it("offers this month, last month and the season so far", () => {
    expect(periodPresets(2026, "2026-12-01")).toEqual([
      { id: "this", label: "December", from: "2026-12", to: "2026-12" },
      { id: "last", label: "November", from: "2026-11", to: "2026-11" },
      { id: "season", label: "Season so far", from: "2026-09", to: "2026-12" },
    ]);
  });

  it("starts on the month just ended during the first week of a month", () => {
    expect(initialPreset(periodPresets(2026, "2026-12-03"), "2026-12-03").id).toBe("last");
    expect(initialPreset(periodPresets(2026, "2026-12-15"), "2026-12-15").id).toBe("this");
    expect(initialPreset(periodPresets(2026, "2026-09-03"), "2026-09-03").id).toBe("this");
  });

  it("has no previous month at the start of the season", () => {
    expect(periodPresets(2026, "2026-09-10").map((preset) => preset.id)).toEqual(["this", "season"]);
  });
});

describe("report figures", () => {
  it("counts lessons as attendance and leaves other reasons out of the rate", () => {
    const counts = countMarks([{ status: "present" }, { status: "lesson" }, { status: "absent" }, { status: "other" }]);
    expect(counts).toEqual({ attended: 2, lessons: 1, absent: 1, other: 1 });
    expect(attendanceRate(counts)).toBeCloseTo(2 / 3);
    expect(attendanceRate(countMarks([{ status: "other" }]))).toBeNull();
  });

  it("summarises a group over its training days", () => {
    const summary = summarizeGroup(
      [1, 2],
      [
        mark(1, "2026-11-02", "present"),
        mark(2, "2026-11-02", "absent"),
        mark(1, "2026-11-04", "lesson"),
        mark(2, "2026-11-04", "cleared"),
        mark(3, "2026-11-06", "present"), // another group's athlete: no training day for this group
      ],
    );
    expect(summary.days).toEqual(["2026-11-02", "2026-11-04"]);
    expect(summary.fullyRecordedDays).toBe(1);
    expect(summary.totals).toEqual({ attended: 2, lessons: 1, absent: 1, other: 0 });
    expect(summary.perAthlete.get(2)).toEqual({ attended: 0, lessons: 0, absent: 1, other: 0, notRecorded: 1 });
    expect(summary.attendedPerDay.get("2026-11-04")).toBe(1);
    expect(summary.recordedShare).toBe(3 / 4);
  });
});
