import "server-only";
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { members } from "@/db/schema";
import type { AuthAccount } from "@/lib/account-status";

/** Remembers that a member used the app; written at most once an hour per person. */
export async function recordSeen(memberId: number): Promise<void> {
  await db
    .update(members)
    .set({ firstSeenAt: sql`coalesce(${members.firstSeenAt}, now())`, lastSeenAt: sql`now()` })
    .where(
      and(
        eq(members.id, memberId),
        or(isNull(members.lastSeenAt), lt(members.lastSeenAt, sql`now() - interval '1 hour'`)),
      ),
    );
}

/** Remembers that someone with access signed in before confirming their e-mail address. */
export async function recordUnverifiedSeen(email: string): Promise<void> {
  await db
    .update(members)
    .set({ unverifiedSeenAt: sql`now()` })
    .where(and(eq(members.email, email), isNull(members.unverifiedSeenAt)));
}

type AuthUserRow = { email?: string; emailVerified?: boolean; email_verified?: boolean; createdAt?: string; created_at?: string };

/**
 * The sign-in service's accounts by e-mail address. Neon Auth keeps its users
 * in the `neon_auth` schema of the same database; when that table cannot be
 * read (local development, another auth setup) this returns `null` and the
 * caller falls back to what the app recorded itself.
 */
export async function getAuthAccounts(): Promise<Map<string, NonNullable<AuthAccount>> | null> {
  let rows: AuthUserRow[];
  try {
    // to_jsonb keeps this independent of the column naming (camelCase or snake_case).
    const result = await db.execute<{ account: AuthUserRow }>(sql`select to_jsonb(u) as account from neon_auth."user" u`);
    rows = result.rows.map((row) => row.account);
  } catch {
    return null;
  }

  const accounts = new Map<string, NonNullable<AuthAccount>>();
  for (const row of rows) {
    if (!row.email) continue;
    const created = row.createdAt ?? row.created_at;
    accounts.set(row.email.trim().toLowerCase(), {
      emailVerified: Boolean(row.emailVerified ?? row.email_verified),
      createdAt: created ? new Date(created) : null,
    });
  }
  return accounts;
}
