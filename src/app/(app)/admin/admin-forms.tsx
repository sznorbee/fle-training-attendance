"use client";

import { useActionState, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { Club, Role } from "@/db/schema";
import { ACCOUNT_STATUS_LABEL, invitationText, type AccountStatus } from "@/lib/account-status";
import { ROLE_LABEL } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils";
import type { MemberRow } from "@/server/members";
import type { RosterAthlete } from "@/server/roster";
import { importAction, removeMemberAction, saveMemberAction, syncAction, type FormState } from "./actions";

function Feedback({ state, success }: { state: FormState<unknown>; success: React.ReactNode }) {
  if (!state) return null;
  return state.ok ? (
    <div role="status" className="rounded-md border border-success-border bg-success-soft px-3 py-2 text-sm text-success-foreground">
      {success}
    </div>
  ) : (
    <p role="alert" className="rounded-md border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger-foreground">
      {state.error}
    </p>
  );
}

export function ImportForm() {
  const [state, action, pending] = useActionState(importAction, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Input type="file" name="file" accept=".xlsx" required aria-label="Attendance file" className="h-11 max-w-sm py-2 sm:h-9 sm:py-1" />
        <Button type="submit" className="h-11 sm:h-9" disabled={pending}>
          {pending ? "Importing…" : "Import"}
        </Button>
      </div>
      <Feedback
        state={state}
        success={
          state?.ok && (
            <ul className="flex flex-col gap-1">
              {state.data.sheets.map((sheet) => (
                <li key={sheet.sheet}>
                  <strong>{sheet.sheet}</strong>: {sheet.athletes} athletes, {sheet.marks} marks.
                  {sheet.warnings.map((warning) => (
                    <span key={warning} className="block text-warning-foreground">
                      {warning}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          )
        }
      />
    </form>
  );
}

export function SyncForm({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState(syncAction, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <Button type="submit" variant="outline" className="h-11 w-fit sm:h-9" disabled={disabled || pending}>
        {pending ? "Syncing…" : "Sync now"}
      </Button>
      <Feedback state={state} success={state?.ok && state.data} />
    </form>
  );
}

/** How the role reads in an invitation: "a CEL coach", "a federation member". */
const ROLE_IN_MESSAGE: Record<Role, (club: string | null) => string> = {
  federation: () => "a federation member",
  club_admin: (club) => `${club ? `the ${club}` : "a"} club admin`,
  coach: (club) => `a ${club ? `${club} ` : ""}coach`,
  athlete: () => "an athlete",
};

const CAN_DO: Record<Role, string> = {
  federation: "You can see and record attendance for all clubs, create PDF reports and manage who has access.",
  club_admin: "You can record attendance for the club, create PDF reports and give access to its coaches and athletes.",
  coach: 'You can record attendance for the club: tap a name for present, use ••• for absent or a reason, and "Finish" marks everyone not yet recorded as absent. You can also create PDF reports.',
  athlete: "You can see your own attendance and download it as a PDF report.",
};

/** Dashed circle, orange "!" or blue check: the status is never told by colour alone. */
function StatusMark({ status }: { status: AccountStatus }) {
  const look = {
    not_signed_up: "border-dashed border-other-border",
    unconfirmed: "border-absent-strong bg-absent-soft text-absent",
    active: "border-primary bg-primary text-primary-foreground",
  }[status];
  return (
    <span aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold", look)}>
      {status === "unconfirmed" ? "!" : status === "active" ? "✓" : ""}
    </span>
  );
}

const ROLE_HELP: Record<Role, string> = {
  club_admin: "Records attendance for one club and gives access to its coaches and athletes.",
  coach: "Records attendance for the athletes of one club.",
  athlete: "Sees their own attendance, nothing else.",
  federation: "Sees and edits every club, and manages this page.",
};

export type Person = MemberRow & {
  account: { status: AccountStatus; added: string; signedUp: string | null; lastSeen: string | null };
};

type MembersPanelProps = {
  people: Person[];
  /** False when the sign-in service's accounts cannot be read: sign-ups then show only once the person logs in. */
  signUpDetailsKnown: boolean;
  /** Clubs to choose from; empty when the club is fixed (a club admin's own club). */
  clubs: Club[];
  athletes: RosterAthlete[];
  /** Roles the signed-in person may hand out. */
  roles: Role[];
};

/** The access form plus the list of people; "Edit" loads a person into the form. */
export function MembersPanel({ people, signUpDetailsKnown, clubs, athletes, roles }: MembersPanelProps) {
  const [editing, setEditing] = useState<MemberRow | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  /** The address saved last, and a counter that gives the form a fresh start after each save. */
  const [saved, setSaved] = useState<{ email: string; count: number }>({ email: "", count: 0 });
  const [filter, setFilter] = useState<AccountStatus | "all">("all");
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const countOf = (status: AccountStatus) => people.filter((person) => person.account.status === status).length;
  const filters: Array<{ value: AccountStatus | "all"; label: string; count: number }> = [
    { value: "all", label: "All", count: people.length },
    { value: "not_signed_up", label: "Not signed up", count: countOf("not_signed_up") },
    { value: "unconfirmed", label: "Unconfirmed", count: countOf("unconfirmed") },
    { value: "active", label: "Active", count: countOf("active") },
  ];
  const shown = filter === "all" ? people : people.filter((person) => person.account.status === filter);

  async function copyInvitation(person: Person) {
    const club = person.clubCode;
    const text = invitationText(
      { name: person.name, email: person.email, roleText: ROLE_IN_MESSAGE[person.role](club), canDo: CAN_DO[person.role] },
      window.location.origin,
      person.account.status,
    );
    await navigator.clipboard.writeText(text);
    setCopiedId(person.id);
  }

  return (
    <div className="flex flex-col gap-5">
      <MemberForm
        // Remount to load the chosen person (or to empty the form again).
        key={`${editing?.id ?? "new"}-${saved.count}`}
        member={editing}
        clubs={clubs}
        athletes={athletes}
        roles={roles}
        onCancel={() => setEditing(null)}
        onSaved={(email) => {
          setEditing(null);
          setSaved((current) => ({ email, count: current.count + 1 }));
        }}
      />
      {saved.email && (
        <p role="status" className="rounded-md border border-success-border bg-success-soft px-3 py-2 text-sm text-success-foreground">
          Access saved for {saved.email}.
        </p>
      )}

      <div className="flex flex-col gap-3 border-t pt-4">
        <p className="text-sm text-muted-foreground">
          {people.length} {people.length === 1 ? "person" : "people"} · {countOf("active")} active ·{" "}
          {people.length - countOf("active")} still to join
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {filters.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
              className={cn(
                "h-11 rounded-full border px-4 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:h-9",
                filter === option.value ? "border-foreground bg-foreground text-background" : "border-input bg-card hover:bg-accent",
              )}
            >
              {option.label} {option.count}
            </button>
          ))}
        </div>
      </div>

      <ul className="flex flex-col divide-y">
        {shown.map((member) => (
          <li key={member.id} className="flex flex-col gap-2 py-3 lg:flex-row lg:items-center lg:gap-4">
            <div className="flex min-w-0 items-start justify-between gap-2 lg:flex-1">
              <div className="min-w-0">
                <p className="truncate font-medium">{member.name ?? member.email}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {[
                    member.name ? member.email : null,
                    member.athleteFamilyName && `${member.athleteFamilyName} ${member.athleteGivenName}`,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No name set"}
                </p>
              </div>
              <Badge variant="secondary" className="shrink-0">
                {[ROLE_LABEL[member.role], member.clubCode].filter(Boolean).join(" · ")}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm lg:w-80 lg:shrink-0">
              <StatusMark status={member.account.status} />
              <span className={cn("font-semibold", member.account.status === "unconfirmed" && "text-absent")}>
                {ACCOUNT_STATUS_LABEL[member.account.status]}
              </span>
              <span className="text-muted-foreground">
                ·{" "}
                {member.account.status === "active"
                  ? member.account.lastSeen
                    ? `last seen ${member.account.lastSeen.toLowerCase()}`
                    : "confirmed, has not opened the app yet"
                  : member.account.status === "unconfirmed" && member.account.signedUp
                    ? `signed up ${member.account.signedUp}`
                    : `added ${member.account.added}`}
              </span>
            </div>

            <div className="flex flex-wrap gap-2 lg:shrink-0">
              {member.account.status !== "active" && (
                <Button variant="outline" className="h-11 sm:h-9" onClick={() => copyInvitation(member)}>
                  {copiedId === member.id ? <Check /> : <Copy />}
                  {copiedId === member.id
                    ? "Copied"
                    : member.account.status === "unconfirmed"
                      ? "Copy reminder text"
                      : "Copy invitation text"}
                </Button>
              )}
              {confirmingId === member.id ? (
                <>
                  <form action={removeMemberAction}>
                    <input type="hidden" name="id" value={member.id} />
                    <Button type="submit" variant="destructive" className="h-11 sm:h-9">
                      Remove access
                    </Button>
                  </form>
                  <Button variant="outline" className="h-11 sm:h-9" onClick={() => setConfirmingId(null)}>
                    Keep
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="outline" className="h-11 sm:h-9" onClick={() => setEditing(member)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    className="h-11 sm:h-9"
                    aria-label={`Remove ${member.email}`}
                    onClick={() => setConfirmingId(member.id)}
                  >
                    Remove
                  </Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {people.length === 0 && <p className="text-sm text-muted-foreground">Nobody has been given access yet.</p>}
      {people.length > 0 && shown.length === 0 && <p className="text-sm text-muted-foreground">Nobody has this status.</p>}
      {people.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Not signed up: no account yet. E-mail not confirmed: signed up, code not entered. Active: confirmed and has
          logged in.
          {!signUpDetailsKnown && " Sign-ups are shown here once the person has logged in for the first time."}
        </p>
      )}
    </div>
  );
}

type MemberFormProps = Pick<MembersPanelProps, "clubs" | "athletes" | "roles"> & {
  member: MemberRow | null;
  onCancel: () => void;
  onSaved: (email: string) => void;
};

function MemberForm({ member, clubs, athletes, roles, onCancel, onSaved }: MemberFormProps) {
  const [state, action, pending] = useActionState(async (previous: FormState, formData: FormData) => {
    const result = await saveMemberAction(previous, formData);
    if (result?.ok) onSaved(String(formData.get("email")));
    return result;
  }, null);
  const [role, setRole] = useState<Role>(member?.role ?? roles[0]);
  const needsClub = (role === "coach" || role === "club_admin") && clubs.length > 0;

  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Label>
          E-mail
          {/* The address identifies the person, so it cannot be changed while editing. */}
          <Input
            type="email"
            name="email"
            required
            readOnly={member !== null}
            defaultValue={member?.email}
            placeholder="coach@example.com"
            className="h-11 read-only:bg-muted sm:h-9"
          />
        </Label>
        <Label>
          Name
          <Input name="name" defaultValue={member?.name ?? ""} placeholder="Optional" className="h-11 sm:h-9" />
        </Label>
        <Label>
          Role
          <NativeSelect name="role" value={role} onChange={(event) => setRole(event.target.value as Role)}>
            {roles.map((option) => (
              <option key={option} value={option}>
                {ROLE_LABEL[option]}
              </option>
            ))}
          </NativeSelect>
        </Label>
        {needsClub && (
          <Label>
            Club
            <NativeSelect name="clubId" defaultValue={member?.clubId ?? ""} required>
              <option value="">Choose a club</option>
              {clubs.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.code}
                </option>
              ))}
            </NativeSelect>
          </Label>
        )}
        {role === "athlete" && (
          <Label>
            Athlete
            <NativeSelect name="athleteId" defaultValue={member?.athleteId ?? ""} required>
              <option value="">Choose an athlete</option>
              {athletes.map((athlete) => (
                <option key={athlete.id} value={athlete.id}>
                  {athlete.familyName} {athlete.givenName} ({athlete.clubCode ?? "no club"})
                </option>
              ))}
            </NativeSelect>
          </Label>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{ROLE_HELP[role]}</p>
      <div className="flex gap-2">
        <Button type="submit" className="h-11 w-fit sm:h-9" disabled={pending}>
          {member ? "Save changes" : "Give access"}
        </Button>
        {member && (
          <Button type="button" variant="outline" className="h-11 sm:h-9" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
      <Feedback state={state} success={null} />
    </form>
  );
}
