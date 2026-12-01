"use client";

import { createContext, use, useState } from "react";
import type { DayStatus } from "@/lib/day-status";
import type { IsoDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Reported = { day: IsoDate; status: DayStatus };
type Progress = { reported: Reported | null; report: (reported: Reported) => void };

const ProgressContext = createContext<Progress | null>(null);

/**
 * Lets the board report the selected day's progress to the week strip, so
 * its dot changes as marks are entered instead of only after a reload.
 */
export function DayProgressProvider({ children }: { children: React.ReactNode }) {
  const [reported, report] = useState<Reported | null>(null);
  return <ProgressContext value={{ reported, report }}>{children}</ProgressContext>;
}

export function useReportDayStatus() {
  return use(ProgressContext)?.report;
}

export const DAY_STATUS_TEXT: Record<DayStatus, string> = {
  none: "",
  partial: ", partly recorded",
  complete: ", everyone recorded",
};

type DotProps = {
  date: IsoDate;
  status: DayStatus;
  /** On the selected (dark) day the dot takes the contrasting colour. */
  selected: boolean;
  /** The selected day follows what is entered on the board below. */
  live?: boolean;
};

/** Hollow dot: partly recorded. Filled dot: everyone recorded. */
export function DayDot({ date, status: initial, selected, live = false }: DotProps) {
  const reported = use(ProgressContext)?.reported;
  // Only a report about this very day counts (not one left over from the previous day).
  const status = live && reported?.day === date ? reported.status : initial;
  const tone = selected ? "border-background bg-background" : "border-primary bg-primary";

  return (
    <>
      <span
        aria-hidden
        className={cn(
          "size-2 rounded-full border-[1.5px]",
          status === "none" ? "border-transparent" : tone,
          status === "partial" && "bg-transparent",
        )}
      />
      {status !== "none" && <span className="sr-only">{DAY_STATUS_TEXT[status]}</span>}
    </>
  );
}
