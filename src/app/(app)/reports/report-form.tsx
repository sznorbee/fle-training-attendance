"use client";

import { useDeferredValue, useState } from "react";
import { Download, Eye, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { PeriodPreset } from "@/lib/reports/period";
import { cn } from "@/lib/utils";

export type ReportKind = "club" | "athlete" | "federation";
type Option = { id: number; label: string };
export type AthleteOption = Option & { detail: string; search: string };

type Props = {
  kinds: ReportKind[];
  clubs: Option[];
  squads: Option[];
  athletes: AthleteOption[];
  months: Array<{ key: string; label: string }>;
  presets: PeriodPreset[];
  /** The period selected when the page opens. */
  initialPeriod: PeriodPreset;
  /** Set for athlete accounts: their own record, nothing to choose. */
  fixedAthleteId: number | null;
};

const KIND_TEXT: Record<ReportKind, { title: string; detail: string }> = {
  club: { title: "Club report", detail: "Every athlete of a club, with totals per athlete" },
  athlete: { title: "Athlete report", detail: "One athlete, month by month and day by day" },
  federation: { title: "Federation overview", detail: "All clubs compared" },
};

const legendClass = "mb-2 text-sm font-semibold text-muted-foreground";

export function ReportForm({ kinds, clubs, squads, athletes, months, presets, initialPeriod, fixedAthleteId }: Props) {
  const [kind, setKind] = useState<ReportKind>(kinds[0]);
  const [clubId, setClubId] = useState(clubs[0]?.id ?? 0);
  const [squadId, setSquadId] = useState(0);
  const [athleteId, setAthleteId] = useState<number | null>(fixedAthleteId);
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState(initialPeriod.from);
  const [to, setTo] = useState(initialPeriod.to);
  const [grid, setGrid] = useState(true);
  const [reasons, setReasons] = useState(true);

  const needle = query.trim().toLowerCase();
  const matches = needle ? athletes.filter((athlete) => athlete.search.includes(needle)).slice(0, 8) : [];
  const chosenAthlete = athletes.find((athlete) => athlete.id === athleteId);

  const ready = kind !== "athlete" || athleteId !== null;
  const params = new URLSearchParams({ kind, from, to });
  if (kind === "club") {
    params.set("club", String(clubId));
    if (squadId) params.set("squad", String(squadId));
  }
  if (kind === "athlete" && athleteId) {
    params.set("athlete", String(athleteId));
    params.set("grid", grid ? "1" : "0");
    params.set("reasons", reasons ? "1" : "0");
  }
  const href = `/api/reports?${params}`;
  const previewHref = `${href}&inline=1`;
  // The preview regenerates a PDF: let quick successive changes settle first.
  const deferredPreview = useDeferredValue(previewHref);

  function choosePeriod(nextFrom: string, nextTo: string) {
    // Keep the range valid whichever end changed.
    if (nextFrom > nextTo) [nextFrom, nextTo] = nextFrom === from ? [nextTo, nextTo] : [nextFrom, nextFrom];
    setFrom(nextFrom);
    setTo(nextTo);
  }

  return (
    <div className="flex flex-col gap-8 pb-28 lg:flex-row lg:items-start lg:pb-0">
      <div className="flex w-full flex-col gap-6 lg:w-[420px] lg:shrink-0">
        {kinds.length > 1 && (
          <fieldset>
            <legend className={legendClass}>1 · Report</legend>
            <div className="flex flex-col gap-2">
              {kinds.map((option) => (
                <label
                  key={option}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border bg-card px-4 py-3 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50",
                    kind === option ? "border-2 border-primary" : "border-input",
                  )}
                >
                  <input
                    type="radio"
                    name="kind"
                    value={option}
                    checked={kind === option}
                    onChange={() => setKind(option)}
                    className="mt-1 size-4 accent-primary"
                  />
                  <span className="flex flex-col">
                    <span className="font-semibold">{KIND_TEXT[option].title}</span>
                    <span className="text-sm text-muted-foreground">{KIND_TEXT[option].detail}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {kind === "club" && (
          <fieldset>
            <legend className={legendClass}>2 · Club</legend>
            <div className="flex gap-2">
              <label className="flex flex-1 flex-col gap-1 text-xs text-muted-foreground">
                Club
                {clubs.length === 1 ? (
                  // A coach's own club: shown, not chosen.
                  <span className="flex h-9 items-center rounded-md border border-input bg-muted px-3 text-base text-foreground md:text-sm">
                    {clubs[0].label}
                  </span>
                ) : (
                  <NativeSelect value={clubId} onChange={(event) => setClubId(Number(event.target.value))}>
                    {clubs.map((club) => (
                      <option key={club.id} value={club.id}>
                        {club.label}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </label>
              <label className="flex flex-1 flex-col gap-1 text-xs text-muted-foreground">
                Squad
                <NativeSelect value={squadId} onChange={(event) => setSquadId(Number(event.target.value))}>
                  <option value={0}>Both squads</option>
                  {squads.map((squad) => (
                    <option key={squad.id} value={squad.id}>
                      {squad.label}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            </div>
          </fieldset>
        )}

        {kind === "athlete" && fixedAthleteId === null && (
          <fieldset className="flex flex-col gap-2">
            <legend className={legendClass}>2 · Athlete</legend>
            {chosenAthlete && (
              <p className="flex items-center justify-between rounded-lg border bg-card px-3 py-2 text-sm">
                <span>
                  <strong>{chosenAthlete.label}</strong> <span className="text-muted-foreground">· {chosenAthlete.detail}</span>
                </span>
                <button type="button" onClick={() => setAthleteId(null)} className="h-9 px-2 font-medium text-primary">
                  Change
                </button>
              </p>
            )}
            {!chosenAthlete && (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Find an athlete"
                    aria-label="Find an athlete"
                    className="h-11 pl-9"
                  />
                </div>
                {matches.length > 0 && (
                  <ul className="overflow-hidden rounded-lg border bg-card">
                    {matches.map((athlete) => (
                      <li key={athlete.id} className="border-t first:border-t-0">
                        <button
                          type="button"
                          onClick={() => {
                            setAthleteId(athlete.id);
                            setQuery("");
                          }}
                          className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-sm hover:bg-accent"
                        >
                          <span className="font-medium">{athlete.label}</span>
                          <span className="text-xs text-muted-foreground">{athlete.detail}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {needle && matches.length === 0 && <p className="text-sm text-muted-foreground">No athlete matches “{query}”.</p>}
              </>
            )}
          </fieldset>
        )}

        <fieldset className="flex flex-col gap-2">
          <legend className={legendClass}>{kinds.length > 1 || fixedAthleteId === null ? "3 · Period" : "Period"}</legend>
          <div className="flex flex-wrap gap-2">
            {presets.map((preset) => {
              const active = preset.from === from && preset.to === to;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => choosePeriod(preset.from, preset.to)}
                  className={cn(
                    "h-11 rounded-full border px-4 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    active ? "border-foreground bg-foreground text-background" : "border-input bg-card hover:bg-accent",
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <label className="flex flex-1 flex-col gap-1 text-xs text-muted-foreground">
              From
              <NativeSelect value={from} onChange={(event) => choosePeriod(event.target.value, to)}>
                {months.map((month) => (
                  <option key={month.key} value={month.key}>
                    {month.label}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="flex flex-1 flex-col gap-1 text-xs text-muted-foreground">
              To
              <NativeSelect value={to} onChange={(event) => choosePeriod(from, event.target.value)}>
                {months.map((month) => (
                  <option key={month.key} value={month.key}>
                    {month.label}
                  </option>
                ))}
              </NativeSelect>
            </label>
          </div>
          <p className="text-xs text-muted-foreground">Reports always cover whole months, from the 1st to the last day.</p>
        </fieldset>

        {kind === "athlete" && (
          <fieldset className="flex flex-col gap-2">
            <legend className={legendClass}>Include</legend>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" checked={grid} onChange={(event) => setGrid(event.target.checked)} className="size-4 accent-primary" />
              Day-by-day grid
            </label>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" checked={reasons} onChange={(event) => setReasons(event.target.checked)} className="size-4 accent-primary" />
              Reasons (competitions, illness…)
            </label>
          </fieldset>
        )}

        {/* Fixed at the bottom on phones, part of the form on wide screens. */}
        <div className="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
          {ready ? (
            <>
              <Button asChild variant="outline" className="h-12 px-4 lg:hidden">
                <a href={previewHref} target="_blank" rel="noreferrer">
                  <Eye />
                  Preview
                </a>
              </Button>
              <Button asChild className="h-12 flex-1 font-bold lg:h-11 lg:flex-none">
                <a href={href} download>
                  <Download />
                  Download PDF
                </a>
              </Button>
            </>
          ) : (
            <Button disabled className="h-12 flex-1 font-bold lg:h-11 lg:flex-none">
              <Download />
              Download PDF
            </Button>
          )}
        </div>
        {!ready && <p className="text-sm text-muted-foreground">Choose an athlete to create the report.</p>}
      </div>

      <section aria-label="Preview" className="hidden min-w-0 flex-1 flex-col gap-2 lg:flex">
        <p className="text-sm font-semibold text-muted-foreground">Preview</p>
        <div className="h-[80vh] overflow-hidden rounded-xl border bg-muted">
          {ready ? (
            <iframe key={deferredPreview} src={deferredPreview} title="Report preview" className="size-full" />
          ) : (
            <p className="p-6 text-sm text-muted-foreground">Choose an athlete to see the preview.</p>
          )}
        </div>
      </section>
    </div>
  );
}
