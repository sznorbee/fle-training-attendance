import { Suspense } from "react";
import type { Metadata } from "next";
import { PageSkeleton } from "@/components/page-skeleton";
import { canAdminister } from "@/lib/auth/permissions";
import { requireViewer } from "@/lib/auth/session";
import { seasonMonths, seasonStartYear, today } from "@/lib/dates";
import { initialPreset, periodPresets } from "@/lib/reports/period";
import { listAthletes, listClubs, listSquads } from "@/server/roster";
import { squadLabel, squadShortLabel } from "@/server/reports";
import { ReportForm, type ReportKind } from "./report-form";

export const metadata: Metadata = { title: "Reports" };

const byName = new Intl.Collator("fr", { sensitivity: "base" });

async function Reports() {
  const viewer = await requireViewer();
  const federation = canAdminister(viewer);
  const worksForClub = viewer.role === "coach" || viewer.role === "club_admin";

  const kinds: ReportKind[] = federation ? ["club", "athlete", "federation"] : worksForClub ? ["club", "athlete"] : ["athlete"];
  const [allClubs, squads, visibleAthletes] = await Promise.all([listClubs(), listSquads(), listAthletes(viewer)]);
  const clubs = federation ? allClubs : allClubs.filter((club) => club.id === viewer.clubId);
  const startYear = seasonStartYear();
  const now = today();
  const presets = periodPresets(startYear, now);

  const athletes = visibleAthletes
    .sort((a, b) => byName.compare(`${a.familyName} ${a.givenName}`, `${b.familyName} ${b.givenName}`))
    .map((athlete) => {
      const label = `${athlete.familyName} ${athlete.givenName}`.trim();
      return {
        id: athlete.id,
        label,
        detail: [athlete.clubCode, squadShortLabel(athlete.squadName)].filter(Boolean).join(" · "),
        search: `${label} ${athlete.givenName} ${athlete.familyName}`.toLowerCase(),
      };
    });

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
        <p className="text-muted-foreground">Create a PDF of attendance for whole months.</p>
      </div>
      {kinds.includes("club") && clubs.length === 0 ? (
        <p className="text-muted-foreground">Your account is not linked to a club yet. Please contact your federation.</p>
      ) : (
        <ReportForm
          kinds={kinds}
          clubs={clubs.map((club) => ({ id: club.id, label: club.code }))}
          squads={squads.map((squad) => ({ id: squad.id, label: squadLabel(squad.name) }))}
          athletes={athletes}
          months={seasonMonths(startYear).map((month) => ({ key: month.key, label: month.label }))}
          presets={presets}
          initialPeriod={initialPreset(presets, now)}
          fixedAthleteId={viewer.role === "athlete" ? viewer.athleteId : null}
        />
      )}
    </>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Reports />
    </Suspense>
  );
}
