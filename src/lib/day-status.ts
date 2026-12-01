/** How far a day's attendance is: nothing, some athletes, or everyone recorded. */
export type DayStatus = "none" | "partial" | "complete";

export function dayStatus(recorded: number, total: number): DayStatus {
  if (recorded === 0 || total === 0) return "none";
  return recorded >= total ? "complete" : "partial";
}
