import { formatDay, isoDate, monthDays, seasonMonths, type IsoDate, type SeasonMonth } from "@/lib/dates";

/** A report always covers whole months of one season, from `from` to `to` (YYYY-MM). */
export type ReportPeriod = {
  from: string;
  to: string;
  first: IsoDate;
  last: IsoDate;
  months: SeasonMonth[];
  label: string;
};

export function parsePeriod(from: string, to: string, seasonStartYear: number): ReportPeriod | null {
  const all = seasonMonths(seasonStartYear);
  const start = all.findIndex((month) => month.key === from);
  const end = all.findIndex((month) => month.key === to);
  if (start === -1 || end === -1 || start > end) return null;

  const months = all.slice(start, end + 1);
  const firstMonth = months[0];
  const lastMonth = months.at(-1)!;
  return {
    from,
    to,
    first: isoDate(firstMonth.year, firstMonth.month, 1),
    last: monthDays(lastMonth.year, lastMonth.month).at(-1)!,
    months,
    label: periodLabel(months),
  };
}

function periodLabel(months: SeasonMonth[]): string {
  const name = (month: SeasonMonth) => formatDay(isoDate(month.year, month.month, 1), { month: "long" });
  const first = months[0];
  const last = months.at(-1)!;
  if (months.length === 1) return first.label;
  if (first.year === last.year) return `${name(first)} – ${name(last)} ${last.year}`;
  return `${first.label} – ${last.label}`;
}

export type PeriodPreset = { id: string; label: string; from: string; to: string };

/** Quick choices for the report form, relative to the current month of the season. */
export function periodPresets(seasonStartYear: number, today: IsoDate): PeriodPreset[] {
  const all = seasonMonths(seasonStartYear);
  const thisMonth = today.slice(0, 7);
  let current = all.findIndex((month) => month.key === thisMonth);
  if (current === -1) current = today < all[0].key ? 0 : all.length - 1;

  const presets: PeriodPreset[] = [
    { id: "this", label: all[current].label.split(" ")[0], from: all[current].key, to: all[current].key },
  ];
  if (current > 0) {
    const previous = all[current - 1];
    presets.push({ id: "last", label: previous.label.split(" ")[0], from: previous.key, to: previous.key });
  }
  presets.push({ id: "season", label: "Season so far", from: all[0].key, to: all[current].key });
  return presets;
}

/** In the first week of a month people usually want the month just ended. */
export function initialPreset(presets: PeriodPreset[], today: IsoDate): PeriodPreset {
  const previous = presets.find((preset) => preset.id === "last");
  return Number(today.slice(8)) <= 7 && previous ? previous : presets[0];
}
