import Image from "next/image";
import Link from "next/link";
import { Swords } from "lucide-react";
import { AccountSheet } from "@/components/account-sheet";
import { NavLinks, type NavLink } from "@/components/nav-links";
import { canManageMembers, canRecordAttendance, ROLE_LABEL, type Viewer } from "@/lib/auth/permissions";
import { requireViewer } from "@/lib/auth/session";
import { logoFor } from "@/lib/logos";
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
  const clubCode = await getClubCode(viewer);
  // The federation's logo for federation users, otherwise the person's club.
  const logoName = viewer.role === "federation" ? "FEDERATION" : clubCode;
  const logo = logoFor(logoName);

  return (
    <>
      <Link href="/" aria-label="Home" className="flex size-8 shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        {logo ? (
          <Image src={logo} alt={`${logoName === "FEDERATION" ? "Federation" : logoName} logo`} width={32} height={32} loading="eager" className="size-8 rounded-[4px]" />
        ) : (
          <Swords className="size-5 text-primary" aria-hidden />
        )}
      </Link>
      <NavLinks links={navLinks(viewer)} />
      <div className="ml-auto flex min-w-0 items-center">
        <AccountSheet
          account={{
            name: viewer.name,
            email: viewer.email,
            role: ROLE_LABEL[viewer.role],
            club: clubCode ?? (viewer.role === "federation" ? "All clubs" : "Not set"),
          }}
        />
      </div>
    </>
  );
}
