import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { athletes, clubs, squads } from "@/db/schema";
import { canAdminister, type Viewer } from "@/lib/auth/permissions";
import { formatDay, today, type IsoDate } from "@/lib/dates";
import {
  attendanceRate,
  countMarks,
  summarizeGroup,
  type Counts,
  type ReportMark,
} from "@/lib/reports/compute";
import type { ReportPeriod } from "@/lib/reports/period";
import { getMarks } from "./attendance";
import { getAthlete } from "./roster";

export class ReportAccessError extends Error {}

export type ReportMeta = { period: ReportPeriod; createdOn: string; createdBy: string };

const meta = (viewer: Viewer, period: ReportPeriod): ReportMeta => ({
  period,
  createdOn: formatDay(today(), { day: "numeric", month: "short", year: "numeric" }),
  createdBy: viewer.name ?? viewer.email,
});

/** "CADRE FEDERAL" → "Cadre federal"; the short form drops "Cadre". */
export const squadLabel = (name: string) => name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
export const squadShortLabel = (name: string) => squadLabel(name.replace(/^cadre\s+/i, ""));

function coachNames(labels: Array<string | null>): string[] {
  const names = labels.flatMap((label) => (label ?? "").split("/")).map((name) => name.trim());
  return [...new Set(names.filter(Boolean))].sort();
}

const athleteRows = (filter: { clubId?: number | null; squadId?: number; athleteId?: number }) =>
  db
    .select({
      id: athletes.id,
      familyName: athletes.familyName,
      givenName: athletes.givenName,
      coachLabel: athletes.coachLabel,
      clubId: athletes.clubId,
      squadId: athletes.squadId,
      squadName: squads.name,
      clubCode: clubs.code,
    })
    .from(athletes)
    .innerJoin(squads, eq(squads.id, athletes.squadId))
    .leftJoin(clubs, eq(clubs.id, athletes.clubId))
    .where(
      and(
        eq(athletes.active, true),
        filter.clubId ? eq(athletes.clubId, filter.clubId) : undefined,
        filter.squadId ? eq(athletes.squadId, filter.squadId) : undefined,
      ),
    )
    .orderBy(asc(athletes.familyName), asc(athletes.givenName));

/* ------------------------------------------------------------------ club */

export type ClubReport = ReportMeta & {
  kind: "club";
  clubCode: string;
  squad: string | null;
  coaches: string[];
  athleteCount: number;
  days: IsoDate[];
  fullyRecordedDays: number;
  totals: Counts;
  rate: number | null;
  attendedPerDay: Array<{ day: IsoDate; attended: number }>;
  ratePerMonth: Array<{ key: string; label: string; rate: number | null }>;
  rows: Array<{ familyName: string; givenName: string; squad: string; counts: Counts; notRecorded: number; rate: number | null }>;
};

export async function getClubReport(
  viewer: Viewer,
  clubId: number,
  squadId: number | undefined,
  period: ReportPeriod,
): Promise<ClubReport> {
  const ownClub = (viewer.role === "coach" || viewer.role === "club_admin") && viewer.clubId === clubId;
  if (!canAdminister(viewer) && !ownClub) throw new ReportAccessError("You can only create reports for your own club.");

  const [club] = await db.select().from(clubs).where(eq(clubs.id, clubId)).limit(1);
  if (!club) throw new ReportAccessError("This club does not exist.");
  const [squad] = squadId ? await db.select().from(squads).where(eq(squads.id, squadId)).limit(1) : [];

  const members = await athleteRows({ clubId, squadId });
  const ids = members.map((athlete) => athlete.id);
  const marks: ReportMark[] = await getMarks(ids, period.first, period.last);
  const summary = summarizeGroup(ids, marks);

  return {
    kind: "club",
    ...meta(viewer, period),
    clubCode: club.code,
    squad: squad ? squadLabel(squad.name) : null,
    coaches: coachNames(members.map((athlete) => athlete.coachLabel)),
    athleteCount: members.length,
    days: summary.days,
    fullyRecordedDays: summary.fullyRecordedDays,
    totals: summary.totals,
    rate: attendanceRate(summary.totals),
    attendedPerDay: summary.days.map((day) => ({ day, attended: summary.attendedPerDay.get(day) ?? 0 })),
    ratePerMonth: period.months.map((month) => ({
      key: month.key,
      label: formatDay(`${month.key}-01`, { month: "short" }),
      rate: attendanceRate(countMarks(marks.filter((mark) => mark.day.startsWith(month.key)))),
    })),
    rows: members.map((athlete) => {
      const counts = summary.perAthlete.get(athlete.id)!;
      return {
        familyName: athlete.familyName,
        givenName: athlete.givenName,
        squad: squadShortLabel(athlete.squadName),
        counts,
        notRecorded: counts.notRecorded,
        rate: attendanceRate(counts),
      };
    }),
  };
}

/* --------------------------------------------------------------- athlete */

export type AthleteReport = ReportMeta & {
  kind: "athlete";
  name: string;
  clubCode: string | null;
  squad: string;
  coaches: string[];
  totals: Counts;
  rate: number | null;
  clubRate: number | null;
  months: Array<{ key: string; label: string; counts: Counts; rate: number | null; clubRate: number | null }>;
  marks: ReportMark[];
  reasons: Array<{ day: IsoDate; note: string }>;
};

export async function getAthleteReport(viewer: Viewer, athleteId: number, period: ReportPeriod): Promise<AthleteReport> {
  // The same visibility as the athlete pages: own record, own club, or everyone for the federation.
  const athlete = await getAthlete(viewer, athleteId);
  if (!athlete) throw new ReportAccessError("This athlete does not exist or is not visible to you.");

  const marks: ReportMark[] = await getMarks([athlete.id], period.first, period.last);
  // The club average covers the whole club (both squads), shown as a comparison only.
  const clubIds = athlete.clubId ? (await athleteRows({ clubId: athlete.clubId })).map((row) => row.id) : [];
  const clubMarks: ReportMark[] = clubIds.length ? await getMarks(clubIds, period.first, period.last) : [];
  const inMonth = (list: ReportMark[], key: string) => list.filter((mark) => mark.day.startsWith(key));
  const totals = countMarks(marks);

  return {
    kind: "athlete",
    ...meta(viewer, period),
    name: `${athlete.givenName} ${athlete.familyName}`.trim(),
    clubCode: athlete.clubCode,
    squad: squadLabel(athlete.squadName),
    coaches: coachNames([athlete.coachLabel]),
    totals,
    rate: attendanceRate(totals),
    clubRate: clubIds.length ? attendanceRate(countMarks(clubMarks)) : null,
    months: period.months.map((month) => {
      const counts = countMarks(inMonth(marks, month.key));
      return {
        key: month.key,
        label: formatDay(`${month.key}-01`, { month: "long" }),
        counts,
        rate: attendanceRate(counts),
        clubRate: clubIds.length ? attendanceRate(countMarks(inMonth(clubMarks, month.key))) : null,
      };
    }),
    marks,
    reasons: marks
      .filter((mark) => mark.status === "other")
      .map((mark) => ({ day: mark.day, note: mark.note ?? "Other" }))
      .sort((a, b) => a.day.localeCompare(b.day)),
  };
}

/* ------------------------------------------------------------ federation */

export type FederationReport = ReportMeta & {
  kind: "federation";
  athleteCount: number;
  squadCount: number;
  totals: Counts;
  rate: number | null;
  recordedShare: number | null;
  clubs: Array<{ code: string; athletes: number; days: number; recordedShare: number | null; lessons: number; rate: number | null }>;
  squads: Array<{ name: string; perMonth: Array<number | null>; total: number | null }>;
  allPerMonth: Array<number | null>;
  monthLabels: string[];
};

export async function getFederationReport(viewer: Viewer, period: ReportPeriod): Promise<FederationReport> {
  if (!canAdminister(viewer)) throw new ReportAccessError("The federation overview is for federation users only.");

  const everyone = await athleteRows({});
  const marks: ReportMark[] = await getMarks(everyone.map((athlete) => athlete.id), period.first, period.last);
  const all = summarizeGroup(everyone.map((athlete) => athlete.id), marks);
  const rateFor = (ids: Set<number>, key?: string) =>
    attendanceRate(countMarks(marks.filter((mark) => ids.has(mark.athleteId) && (!key || mark.day.startsWith(key)))));

  const byClub = Map.groupBy(everyone, (athlete) => athlete.clubCode ?? "No club");
  const bySquad = Map.groupBy(everyone, (athlete) => athlete.squadName);

  return {
    kind: "federation",
    ...meta(viewer, period),
    athleteCount: everyone.length,
    squadCount: bySquad.size,
    totals: all.totals,
    rate: attendanceRate(all.totals),
    recordedShare: all.recordedShare,
    clubs: [...byClub]
      .map(([code, members]) => {
        const summary = summarizeGroup(members.map((athlete) => athlete.id), marks);
        return {
          code,
          athletes: members.length,
          days: summary.days.length,
          recordedShare: summary.recordedShare,
          lessons: summary.totals.lessons,
          rate: attendanceRate(summary.totals),
        };
      })
      .sort((a, b) => (a.code === "No club" ? 1 : b.code === "No club" ? -1 : b.athletes - a.athletes)),
    squads: [...bySquad].map(([name, members]) => {
      const ids = new Set(members.map((athlete) => athlete.id));
      return { name: squadLabel(name), perMonth: period.months.map((month) => rateFor(ids, month.key)), total: rateFor(ids) };
    }),
    allPerMonth: period.months.map((month) => rateFor(new Set(everyone.map((athlete) => athlete.id)), month.key)),
    monthLabels: period.months.map((month) => formatDay(`${month.key}-01`, { month: "short" })),
  };
}
