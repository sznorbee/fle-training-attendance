import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/page-skeleton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { assignableRoles, canAdminister } from "@/lib/auth/permissions";
import { requireMemberManager } from "@/lib/auth/session";
import { accountStatus, relativeDay, shortDate, signedUpAt } from "@/lib/account-status";
import { getAuthAccounts } from "@/server/accounts";
import { listMembers } from "@/server/members";
import { getClubCode, listAthletes, listClubs } from "@/server/roster";
import { countPendingMarks, getLastSyncRun, isSheetSyncConfigured } from "@/server/sync";
import { ImportForm, MembersPanel, SyncForm } from "./admin-forms";

export const metadata: Metadata = { title: "Admin" };

const formatDateTime = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Luxembourg" }).format(date);

/** Importing the file and the sheet sync: federation only. */
async function FederationTools() {
  const [pending, lastRun] = await Promise.all([countPendingMarks(), getLastSyncRun()]);
  const syncConfigured = isSheetSyncConfigured();

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Import the attendance file</CardTitle>
          <CardDescription>
            Upload the federation&apos;s .xlsx file to load squads, athletes and the marks recorded so far. You can
            import again at any time: marks recorded in this app are never overwritten.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ImportForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Shared sheet sync</CardTitle>
          <CardDescription>
            Once a day, marks recorded here are written into the shared Google Sheet. Only those cells are changed.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p>
            <strong>{pending}</strong> {pending === 1 ? "mark is" : "marks are"} waiting to be written.
            {lastRun?.finishedAt && (
              <span className="text-muted-foreground">
                {" "}
                Last run {formatDateTime(lastRun.finishedAt)}: {lastRun.message}
              </span>
            )}
          </p>
          {!syncConfigured && (
            <p className="text-muted-foreground">
              The sync is switched off because the Google Sheet is not connected yet. Until it is, marks stay safely in
              this app. Whoever maintains the app can connect it by following “Daily sync” in the README.
            </p>
          )}
          <SyncForm disabled={!syncConfigured} />
        </CardContent>
      </Card>
    </>
  );
}

async function Admin() {
  const viewer = await requireMemberManager();
  const isFederation = canAdminister(viewer);
  const [members, clubs, athletes, clubCode, authAccounts] = await Promise.all([
    listMembers(viewer),
    listClubs(),
    listAthletes(viewer),
    getClubCode(viewer),
    getAuthAccounts(),
  ]);
  const now = new Date();
  const people = members.map((member) => {
    // `undefined` = the sign-in service could not be asked; `null` = it has no account for this address.
    const auth = authAccounts ? (authAccounts.get(member.email) ?? null) : undefined;
    const signedUp = signedUpAt(member, auth);
    return {
      ...member,
      account: {
        status: accountStatus(member, auth),
        added: shortDate(member.createdAt),
        signedUp: signedUp ? shortDate(signedUp) : null,
        lastSeen: member.lastSeenAt ? relativeDay(member.lastSeenAt, now) : null,
      },
    };
  });

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>

      {isFederation && <FederationTools />}

      <Card>
        <CardHeader>
          <CardTitle>People and access</CardTitle>
          <CardDescription>
            Access is granted by e-mail address: the person signs up with that address and gets the role you choose.{" "}
            {isFederation
              ? "Club admins manage the coaches and athletes of their own club."
              : `You manage the coaches and athletes of ${clubCode ?? "your club"}.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MembersPanel
            people={people}
            signUpDetailsKnown={authAccounts !== null}
            // Only the federation chooses a club; a club admin's entries are for their own club.
            clubs={isFederation ? clubs : []}
            athletes={athletes}
            roles={assignableRoles(viewer)}
          />
        </CardContent>
      </Card>
    </>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Admin />
    </Suspense>
  );
}
