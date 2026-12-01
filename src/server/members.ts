import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { athletes, clubs, members, type Role } from "@/db/schema";
import { canManageMember, type Viewer } from "@/lib/auth/permissions";

export type MemberInput = {
  email: string;
  name: string | null;
  role: Role;
  clubId: number | null;
  athleteId: number | null;
};

export type MemberRow = Awaited<ReturnType<typeof listMembers>>[number];

export class AccessDeniedError extends Error {
  constructor(message = "You are not allowed to manage this person's access.") {
    super(message);
  }
}

/** Access entries the viewer is allowed to manage. */
export async function listMembers(viewer: Viewer) {
  const rows = await db
    .select({
      id: members.id,
      email: members.email,
      name: members.name,
      role: members.role,
      clubId: members.clubId,
      athleteId: members.athleteId,
      createdAt: members.createdAt,
      firstSeenAt: members.firstSeenAt,
      lastSeenAt: members.lastSeenAt,
      unverifiedSeenAt: members.unverifiedSeenAt,
      clubCode: clubs.code,
      athleteFamilyName: athletes.familyName,
      athleteGivenName: athletes.givenName,
    })
    .from(members)
    .leftJoin(clubs, eq(clubs.id, members.clubId))
    .leftJoin(athletes, eq(athletes.id, members.athleteId))
    .orderBy(asc(members.role), asc(members.email));
  return rows.filter((member) => canManageMember(viewer, member));
}

/** Grants (or changes) access for an e-mail address. */
export async function saveMember(viewer: Viewer, input: MemberInput): Promise<void> {
  const email = input.email.trim().toLowerCase();
  const values = {
    name: input.name,
    role: input.role,
    // Every entry belongs to a club except federation ones; an athlete account
    // takes the club of the athlete it is linked to.
    clubId: await clubFor(input),
    athleteId: input.role === "athlete" ? input.athleteId : null,
  };
  if (!canManageMember(viewer, values)) throw new AccessDeniedError();

  // An existing entry must also be one the viewer may touch, so a club admin
  // cannot take over (or demote) someone from the federation or another club.
  const [existing] = await db.select().from(members).where(eq(members.email, email)).limit(1);
  if (existing && !canManageMember(viewer, existing)) {
    throw new AccessDeniedError("This address already has access that you cannot change.");
  }

  await db
    .insert(members)
    .values({ email, ...values })
    .onConflictDoUpdate({ target: members.email, set: values });
}

async function clubFor(input: MemberInput): Promise<number | null> {
  if (input.role === "federation") return null;
  if (input.role !== "athlete") return input.clubId;
  if (input.athleteId === null) return null;
  const [athlete] = await db
    .select({ clubId: athletes.clubId })
    .from(athletes)
    .where(eq(athletes.id, input.athleteId))
    .limit(1);
  return athlete?.clubId ?? null;
}

export async function removeMember(viewer: Viewer, id: number): Promise<void> {
  const [member] = await db.select().from(members).where(eq(members.id, id)).limit(1);
  if (!member) return;
  if (!canManageMember(viewer, member)) throw new AccessDeniedError();
  await db.delete(members).where(eq(members.id, id));
}
