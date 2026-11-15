ALTER TYPE "public"."member_role" ADD VALUE 'club_admin' BEFORE 'coach';--> statement-breakpoint
-- Athlete accounts now carry the club of their athlete, so a club admin can manage them.
UPDATE "members" SET "club_id" = "athletes"."club_id" FROM "athletes" WHERE "members"."athlete_id" = "athletes"."id" AND "members"."role" = 'athlete';
