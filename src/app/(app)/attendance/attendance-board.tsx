"use client";

import { useEffect, useState, useTransition } from "react";
import { Ellipsis, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { IsoDate } from "@/lib/dates";
import { MARK_STYLE, OTHER_REASONS, type RecordableStatus } from "@/lib/mark-style";
import { cn } from "@/lib/utils";
import type { RosterAthlete } from "@/server/roster";
import { clearMarksAction, markUnrecordedAbsentAction, saveMarkAction, type ActionResult } from "./actions";
import { dayStatus } from "@/lib/day-status";
import { useReportDayStatus } from "./day-progress";

export type BoardMark = { status: RecordableStatus; note: string | null };
type Marks = Record<number, BoardMark | undefined>;

type Props = { day: IsoDate; athletes: RosterAthlete[]; initialMarks: Marks };

type SaveState = { kind: "idle" } | { kind: "saved" } | { kind: "error"; message: string };

/** How long the "Undo" for a single change stays on screen. */
const UNDO_VISIBLE_MS = 8000;

/** A change that can be taken back from the summary bar. */
type Undo = { message: string; buttonLabel: string; revert: () => void; expires: boolean };

const markLabel = (mark: BoardMark | undefined) =>
  !mark ? "Not recorded" : mark.status === "other" ? (mark.note ?? "Other") : MARK_STYLE[mark.status].label;

const PILL_CLASS: Record<RecordableStatus | "open", string> = {
  present: "border-primary bg-primary text-primary-foreground",
  lesson: "border-foreground bg-foreground text-background",
  absent: "border-absent-strong bg-card text-absent",
  other: "border-other-border bg-other-soft text-foreground",
  open: "border-dashed border-other-border bg-card text-muted-foreground",
};

export function AttendanceBoard({ day, athletes, initialMarks }: Props) {
  const [marks, setMarks] = useState<Marks>(initialMarks);
  const [saveState, setSaveState] = useState<SaveState>({ kind: "idle" });
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [confirmingFinish, setConfirmingFinish] = useState(false);
  const [undo, setUndo] = useState<Undo | null>(null);

  // The undo for a single change steps aside after a while; "finish" stays until the next change.
  useEffect(() => {
    if (!undo?.expires) return;
    const timer = setTimeout(() => setUndo(null), UNDO_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  const unrecorded = athletes.filter((athlete) => !marks[athlete.id]);

  // Keep the selected day's dot in the week strip in step with the board.
  const reportDayStatus = useReportDayStatus();
  const status = dayStatus(athletes.length - unrecorded.length, athletes.length);
  useEffect(() => reportDayStatus?.({ day, status }), [reportDayStatus, day, status]);
  const count = (status: RecordableStatus) => athletes.filter((a) => marks[a.id]?.status === status).length;
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? athletes.filter((a) => `${a.familyName} ${a.givenName} ${a.familyName}`.toLowerCase().includes(needle))
    : athletes;

  /** Applies a change at once, then saves it; puts the old marks back if saving fails. */
  function apply(changes: Marks, save: () => Promise<ActionResult<unknown>>, undoAfter?: (data: unknown) => Undo) {
    const previous = Object.fromEntries(Object.keys(changes).map((id) => [id, marks[Number(id)]]));
    setMarks((current) => ({ ...current, ...changes }));
    setConfirmingFinish(false);
    setUndo(null);
    startTransition(async () => {
      const result = await save();
      if (result.ok) {
        setSaveState({ kind: "saved" });
        if (undoAfter) setUndo(undoAfter(result.data));
      } else {
        setMarks((current) => ({ ...current, ...previous }));
        setSaveState({ kind: "error", message: result.error });
      }
    });
  }

  const saveMark = (athleteId: number, mark: BoardMark | undefined) => () =>
    saveMarkAction({ athleteId, day, status: mark?.status ?? "cleared", note: mark?.note ?? null });

  function setMark(athlete: RosterAthlete, next: BoardMark | undefined) {
    const previous = marks[athlete.id];
    // A first entry is easy to redo; changing an existing one can be taken back.
    const undoAfter = previous
      ? (): Undo => ({
          message: `${athlete.familyName}: ${markLabel(previous)} → ${next ? markLabel(next) : "cleared"}`,
          buttonLabel: "Undo",
          expires: true,
          revert: () => apply({ [athlete.id]: previous }, saveMark(athlete.id, previous)),
        })
      : undefined;
    apply({ [athlete.id]: next }, saveMark(athlete.id, next), undoAfter);
  }

  function finish() {
    const athleteIds = unrecorded.map((athlete) => athlete.id);
    apply(
      Object.fromEntries(athleteIds.map((id) => [id, { status: "absent", note: null } as BoardMark])),
      () => markUnrecordedAbsentAction({ athleteIds, day }),
      (data) => {
        const markedIds = data as number[];
        return {
          message: `Marked ${markedIds.length} absent`,
          buttonLabel: `Undo ${markedIds.length} absent`,
          expires: false,
          revert: () =>
            apply(Object.fromEntries(markedIds.map((id) => [id, undefined])), () =>
              clearMarksAction({ athleteIds: markedIds, day }),
            ),
        };
      },
    );
  }

  return (
    <>
      {athletes.length > 8 && (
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
      )}

      <p className="text-sm text-muted-foreground">
        Tap a name to mark it present. To change a recorded name, tap it and choose. Use{" "}
        <Ellipsis className="inline size-4" aria-label="the menu" /> for absent or another reason.
      </p>

      {/* Bottom padding keeps the last rows clear of the fixed summary bar. */}
      <ul className="flex flex-col gap-1.5 pb-32">
        {visible.map((athlete) => (
          <AthleteRow
            key={athlete.id}
            athlete={athlete}
            mark={marks[athlete.id]}
            expanded={expandedId === athlete.id}
            onToggleExpanded={() => setExpandedId(expandedId === athlete.id ? null : athlete.id)}
            onChange={(next) => {
              setExpandedId(null);
              setMark(athlete, next);
            }}
          />
        ))}
        {visible.length === 0 && <li className="py-6 text-center text-muted-foreground">No athlete matches “{query}”.</li>}
      </ul>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_12px_var(--bar-shadow)]">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold sm:text-base">
              {count("present") + count("lesson")} present · {count("lesson")} {count("lesson") === 1 ? "lesson" : "lessons"} ·{" "}
              {count("absent")} absent
            </p>
            {undo ? (
              <p role="status" className="truncate text-sm text-muted-foreground">
                {undo.message}
              </p>
            ) : (
              <SaveStatus state={saveState} saving={isPending} unrecorded={unrecorded.length} />
            )}
          </div>

          {undo ? (
            <Button variant="outline" className="h-12 px-4" disabled={isPending} onClick={undo.revert}>
              {undo.buttonLabel}
            </Button>
          ) : confirmingFinish ? (
            <div className="flex gap-2">
              <Button variant="outline" className="h-12 px-4" onClick={() => setConfirmingFinish(false)}>
                Cancel
              </Button>
              <Button className="h-12 px-4" disabled={isPending} onClick={finish}>
                Mark {unrecorded.length} absent
              </Button>
            </div>
          ) : (
            unrecorded.length > 0 && (
              <Button className="h-12 px-3.5 font-bold" disabled={isPending} onClick={() => setConfirmingFinish(true)}>
                Finish: {unrecorded.length} absent
              </Button>
            )
          )}
        </div>
      </div>
    </>
  );
}

function SaveStatus({ state, saving, unrecorded }: { state: SaveState; saving: boolean; unrecorded: number }) {
  if (state.kind === "error") {
    return (
      <p role="alert" className="text-sm font-medium text-danger">
        Not saved: {state.message}
      </p>
    );
  }
  const progress = unrecorded === 0 ? "Everyone recorded" : `${unrecorded} not recorded yet`;
  return (
    <p role="status" className="text-sm text-muted-foreground">
      {progress}
      {saving ? " · Saving…" : state.kind === "saved" ? " · Saved" : ""}
    </p>
  );
}

type RowProps = {
  athlete: RosterAthlete;
  mark: BoardMark | undefined;
  expanded: boolean;
  onToggleExpanded: () => void;
  onChange: (next: BoardMark | undefined) => void;
};

function AthleteRow({ athlete, mark, expanded, onToggleExpanded, onChange }: RowProps) {
  const name = `${athlete.familyName} ${athlete.givenName}`;
  const details = [athlete.clubCode, athlete.coachLabel && `Coach ${athlete.coachLabel}`].filter(Boolean).join(" · ");
  const label = markLabel(mark);
  const sideButtonClass =
    "flex items-center justify-center outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset";

  return (
    <li
      className={cn(
        "overflow-hidden rounded-2xl border bg-card",
        mark?.status === "absent" && "border-absent-border bg-absent-soft",
        (mark?.status === "present" || mark?.status === "lesson") && "border-present-border",
      )}
    >
      <div className="flex items-stretch">
        {/* One tap records an open row. A recorded row only opens its options,
            so a stray touch never changes what was entered. */}
        <button
          type="button"
          onClick={mark ? onToggleExpanded : () => onChange({ status: "present", note: null })}
          aria-expanded={mark ? expanded : undefined}
          aria-label={mark ? `${name}: ${label}. Change.` : `${name}: not recorded. Mark present.`}
          className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pr-1 pl-3.5 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">
              {athlete.familyName} <span className="font-normal">{athlete.givenName}</span>
            </span>
            {details && <span className="block truncate text-xs text-muted-foreground">{details}</span>}
          </span>
          <span
            className={cn(
              "inline-flex h-9 max-w-32 min-w-23 items-center justify-center truncate rounded-full border px-3 text-sm font-bold",
              PILL_CLASS[mark?.status ?? "open"],
            )}
          >
            {mark ? label : "Tap"}
          </span>
        </button>

        {mark?.status === "present" ? (
          <button
            type="button"
            onClick={() => onChange({ status: "lesson", note: null })}
            aria-label={`Add a lesson for ${name}`}
            className={cn(sideButtonClass, "gap-1 px-3 text-sm font-semibold text-foreground")}
          >
            <Plus className="size-4" />
            Lesson
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-expanded={expanded}
            aria-label={`More options for ${name}`}
            className={cn(sideButtonClass, "w-12 text-muted-foreground")}
          >
            <Ellipsis className="size-5" />
          </button>
        )}
      </div>

      {expanded && <MoreOptions mark={mark} onChange={onChange} />}
    </li>
  );
}

function MoreOptions({ mark, onChange }: Pick<RowProps, "mark" | "onChange">) {
  const customNote = mark?.status === "other" && !OTHER_REASONS.includes(mark.note as never) ? (mark.note ?? "") : "";
  const optionClass = "h-11 px-4";

  return (
    <div className="flex flex-col gap-2 border-t bg-card p-3">
      <div className="flex flex-wrap gap-2">
        {(["present", "lesson", "absent"] as const).map((status) => {
          const current = mark?.status === status;
          return (
            <Button
              key={status}
              variant="outline"
              aria-pressed={current}
              disabled={current}
              className={cn(optionClass, current ? cn(PILL_CLASS[status], "disabled:opacity-100") : status === "absent" && "border-absent-strong text-absent")}
              onClick={() => onChange({ status, note: null })}
            >
              {MARK_STYLE[status].label}
            </Button>
          );
        })}
        {OTHER_REASONS.map((reason) => (
          <Button key={reason} variant="outline" className={optionClass} onClick={() => onChange({ status: "other", note: reason })}>
            {reason}
          </Button>
        ))}
        {mark && (
          <Button variant="ghost" className={optionClass} onClick={() => onChange(undefined)}>
            Clear
          </Button>
        )}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const note = String(new FormData(event.currentTarget).get("note") ?? "").trim();
          if (note) onChange({ status: "other", note });
        }}
      >
        <Input name="note" defaultValue={customNote} maxLength={60} placeholder="Other reason, e.g. the venue" aria-label="Other reason" className="h-11" />
        <Button type="submit" variant="outline" className={optionClass}>
          Save
        </Button>
      </form>
    </div>
  );
}
