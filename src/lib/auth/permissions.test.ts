import { describe, expect, it } from "vitest";
import {
  assignableRoles,
  athleteScope,
  canAdminister,
  canEditAthlete,
  canManageMember,
  canManageMembers,
  canViewAthlete,
  type Viewer,
} from "./permissions";

const base = { email: "x@example.test", name: null, clubId: null, athleteId: null };
const federation: Viewer = { ...base, role: "federation" };
const celCoach: Viewer = { ...base, role: "coach", clubId: 1 };
const celAdmin: Viewer = { ...base, role: "club_admin", clubId: 1 };
const athlete: Viewer = { ...base, role: "athlete", clubId: 1, athleteId: 10 };

const celAthlete = { id: 10, clubId: 1 };
const otherCelAthlete = { id: 11, clubId: 1 };
const esudAthlete = { id: 20, clubId: 2 };

describe("permissions", () => {
  it("lets the federation see and edit everyone", () => {
    expect(canEditAthlete(federation, esudAthlete)).toBe(true);
    expect(canViewAthlete(federation, celAthlete)).toBe(true);
    expect(canAdminister(federation)).toBe(true);
  });

  it("limits coaches to their own club", () => {
    expect(canEditAthlete(celCoach, celAthlete)).toBe(true);
    expect(canEditAthlete(celCoach, esudAthlete)).toBe(false);
    expect(canViewAthlete(celCoach, esudAthlete)).toBe(false);
    expect(canAdminister(celCoach)).toBe(false);
  });

  it("gives a coach without a club no access", () => {
    const orphan: Viewer = { ...base, role: "coach" };
    expect(athleteScope(orphan)).toEqual({ kind: "none" });
    expect(canEditAthlete(orphan, { id: 1, clubId: null })).toBe(false);
  });

  it("lets athletes only read their own record", () => {
    expect(canViewAthlete(athlete, celAthlete)).toBe(true);
    expect(canViewAthlete(athlete, otherCelAthlete)).toBe(false);
    expect(canEditAthlete(athlete, celAthlete)).toBe(false);
  });

  it("lets a club admin record attendance for their club only", () => {
    expect(canEditAthlete(celAdmin, celAthlete)).toBe(true);
    expect(canEditAthlete(celAdmin, esudAthlete)).toBe(false);
    expect(canViewAthlete(celAdmin, esudAthlete)).toBe(false);
    expect(canAdminister(celAdmin)).toBe(false);
  });

  it("lets a club admin manage coaches and athletes of their own club", () => {
    expect(canManageMembers(celAdmin)).toBe(true);
    expect(assignableRoles(celAdmin)).toEqual(["coach", "athlete"]);
    expect(canManageMember(celAdmin, { role: "coach", clubId: 1 })).toBe(true);
    expect(canManageMember(celAdmin, { role: "athlete", clubId: 1 })).toBe(true);
    expect(canManageMember(celAdmin, { role: "coach", clubId: 2 })).toBe(false);
    expect(canManageMember(celAdmin, { role: "club_admin", clubId: 1 })).toBe(false);
    expect(canManageMember(celAdmin, { role: "federation", clubId: null })).toBe(false);
  });

  it("keeps access management away from coaches, athletes and club admins without a club", () => {
    expect(canManageMembers(celCoach)).toBe(false);
    expect(canManageMembers(athlete)).toBe(false);
    expect(canManageMembers({ ...base, role: "club_admin" })).toBe(false);
    expect(canManageMember(celCoach, { role: "athlete", clubId: 1 })).toBe(false);
  });

  it("lets the federation manage every entry and appoint club admins", () => {
    expect(assignableRoles(federation)).toContain("club_admin");
    expect(canManageMember(federation, { role: "federation", clubId: null })).toBe(true);
  });
});
