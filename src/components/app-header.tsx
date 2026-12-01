import { AccountSheet } from "@/components/account-sheet";
import { NavLinks, type NavLink } from "@/components/nav-links";
import { canManageMembers, canRecordAttendance, ROLE_LABEL, type Viewer } from "@/lib/auth/permissions";
import { requireViewer } from "@/lib/auth/session";
import { getClubCode } from "@/server/roster";

function navLinks(viewer: Viewer): NavLink[] {
  if (!canRecordAttendance(viewer)) {
    return viewer.athleteId
      ? [
          { href: `/athletes/${viewer.athleteId}`, label: "My attendance" },
          { href: "/reports", label: "Reports" },
        ]
      : [];
  }
  return [
    { href: "/attendance", label: "Attendance" },
    { href: "/overview", label: "Overview" },
    { href: "/reports", label: "Reports" },
    ...(canManageMembers(viewer) ? [{ href: "/admin", label: "Admin" }] : []),
  ];
}

export async function AppHeader() {
  const viewer = await requireViewer();
  return (
    <>
      <NavLinks links={navLinks(viewer)} />
      <div className="ml-auto flex min-w-0 items-center">
        <AccountSheet
          account={{
            name: viewer.name,
            email: viewer.email,
            role: ROLE_LABEL[viewer.role],
            club: (await getClubCode(viewer)) ?? (viewer.role === "federation" ? "All clubs" : "Not set"),
          }}
        />
      </div>
    </>
  );
}
