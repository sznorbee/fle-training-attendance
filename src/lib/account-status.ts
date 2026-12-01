import type { IsoDate } from "@/lib/dates";

/** Where a person is on the way from "given access" to "using the app". */
export type AccountStatus = "not_signed_up" | "unconfirmed" | "active";

export const ACCOUNT_STATUS_LABEL: Record<AccountStatus, string> = {
  not_signed_up: "Not signed up",
  unconfirmed: "E-mail not confirmed",
  active: "Active",
};

/** What the app recorded itself about a person. */
export type SeenByApp = { firstSeenAt: Date | null; unverifiedSeenAt: Date | null };

/** The sign-in service's record for an address; `undefined` when that service cannot be asked. */
export type AuthAccount = { emailVerified: boolean; createdAt: Date | null } | null | undefined;

export function accountStatus(seen: SeenByApp, auth: AuthAccount): AccountStatus {
  if (seen.firstSeenAt || auth?.emailVerified) return "active";
  if (auth || seen.unverifiedSeenAt) return "unconfirmed";
  return "not_signed_up";
}

/** When the person created their account, as far as it is known. */
export function signedUpAt(seen: SeenByApp, auth: AuthAccount): Date | null {
  return auth?.createdAt ?? seen.unverifiedSeenAt ?? seen.firstSeenAt;
}

const dayOf = (date: Date, timeZone: string): IsoDate => new Intl.DateTimeFormat("en-CA", { timeZone }).format(date);

/** "Today", "Yesterday", "5 days ago", then the date. */
export function relativeDay(date: Date, now: Date, timeZone = "Europe/Luxembourg"): string {
  const days = Math.round((Date.parse(dayOf(now, timeZone)) - Date.parse(dayOf(date, timeZone))) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return shortDate(date, timeZone);
}

export function shortDate(date: Date, timeZone = "Europe/Luxembourg"): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone }).format(date);
}

type Invitee = { name: string | null; email: string; roleText: string; canDo: string };

/** A message to send by chat or e-mail to someone who has not joined yet. */
export function invitationText(person: Invitee, appUrl: string, status: AccountStatus): string {
  const greeting = person.name ? `Hi ${person.name.split(" ")[0]}!` : "Hi!";
  if (status === "unconfirmed") {
    return [
      `${greeting} Your account for the training attendance app is almost ready: your e-mail address still needs to be confirmed.`,
      "",
      `1. Open ${appUrl}`,
      `2. Sign in with ${person.email}`,
      `3. Tap "Enter code", then "Resend Verification Email", and enter the 6-digit code you receive (check spam if it does not arrive)`,
      "",
      "Let me know if anything does not work!",
    ].join("\n");
  }
  return [
    `${greeting} I have added you as ${person.roleText} in our training attendance app.`,
    "",
    `1. Open ${appUrl}`,
    `2. Tap "Sign Up" and use this e-mail address: ${person.email}`,
    "3. Enter the 6-digit code you receive by e-mail (check spam if it does not arrive within a few minutes)",
    "",
    person.canDo,
    "",
    "Let me know if anything does not work!",
  ].join("\n");
}
