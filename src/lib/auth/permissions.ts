import type { Role } from "@/db/schema";

/** The signed-in person, as far as authorisation is concerned. */
export type Viewer = {
  email: string;
  name: string | null;
  role: Role;
  clubId: number | null;
  athleteId: number | null;
};

type AthleteRef = { id: number; clubId: number | null };

/** Which athletes a viewer may see. */
export type AthleteScope =
  | { kind: "all" }
  | { kind: "club"; clubId: number }
  | { kind: "athlete"; athleteId: number }
  | { kind: "none" };

export function athleteScope(viewer: Viewer): AthleteScope {
  switch (viewer.role) {
    case "federation":
      return { kind: "all" };
    case "club_admin":
    case "coach":
      return viewer.clubId === null ? { kind: "none" } : { kind: "club", clubId: viewer.clubId };
    case "athlete":
      return viewer.athleteId === null
        ? { kind: "none" }
        : { kind: "athlete", athleteId: viewer.athleteId };
  }
}

export function canViewAthlete(viewer: Viewer, athlete: AthleteRef): boolean {
  const scope = athleteScope(viewer);
  switch (scope.kind) {
    case "all":
      return true;
    case "club":
      return athlete.clubId === scope.clubId;
    case "athlete":
      return athlete.id === scope.athleteId;
    case "none":
      return false;
  }
}

/** Coaches and club admins record attendance for their own club; the federation for everyone. */
export function canEditAthlete(viewer: Viewer, athlete: AthleteRef): boolean {
  if (viewer.role === "federation") return true;
  const worksForClub = viewer.role === "coach" || viewer.role === "club_admin";
  return worksForClub && viewer.clubId !== null && athlete.clubId === viewer.clubId;
}

export const canRecordAttendance = (viewer: Viewer) => viewer.role !== "athlete";

/** Importing the file and running the sheet sync. */
export const canAdminister = (viewer: Viewer) => viewer.role === "federation";

export const ROLE_LABEL: Record<Role, string> = {
  federation: "Federation",
  club_admin: "Club admin",
  coach: "Coach",
  athlete: "Athlete",
};

/** Roles the viewer may hand out. Club admins are appointed by the federation only. */
export function assignableRoles(viewer: Viewer): Role[] {
  if (viewer.role === "federation") return ["coach", "athlete", "club_admin", "federation"];
  if (viewer.role === "club_admin" && viewer.clubId !== null) return ["coach", "athlete"];
  return [];
}

/** Giving, changing and removing access: the federation for everyone, a club admin for their club. */
export const canManageMembers = (viewer: Viewer) => assignableRoles(viewer).length > 0;

type MemberRef = { role: Role; clubId: number | null };

/** Whether the viewer may create, change or remove this particular access entry. */
export function canManageMember(viewer: Viewer, member: MemberRef): boolean {
  if (viewer.role === "federation") return true;
  return assignableRoles(viewer).includes(member.role) && member.clubId === viewer.clubId;
}
