import { z } from "zod";
import { getAccess } from "@/lib/auth/session";
import { seasonStartYear } from "@/lib/dates";
import { parsePeriod } from "@/lib/reports/period";
import { renderReport } from "@/lib/reports/render";
import { getAthleteReport, getClubReport, getFederationReport, ReportAccessError } from "@/server/reports";

const id = z.coerce.number().int().positive();
/** "1"/"0" query flags with a default when absent. */
const flag = (fallback: "0" | "1") =>
  z
    .enum(["0", "1"])
    .default(fallback)
    .transform((value) => value === "1");
const month = z.string().regex(/^\d{4}-\d{2}$/);

const querySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("club"), club: id, squad: id.optional() }),
  z.object({ kind: z.literal("athlete"), athlete: id }),
  z.object({ kind: z.literal("federation") }),
]);
const commonSchema = z.object({ from: month, to: month, grid: flag("1"), reasons: flag("1"), inline: flag("0") });

/** A file name without spaces or accents, e.g. "attendance-club-CEL-2026-11.pdf". */
const fileName = (...parts: string[]) =>
  `attendance-${parts
    .join("-")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^A-Za-z0-9-]+/g, "-")}.pdf`;

/** GET /api/reports?kind=club&club=3&from=2026-11&to=2026-11 → a PDF. */
export async function GET(request: Request) {
  const access = await getAccess();
  if (access.state !== "ok") return new Response("Sign in to create reports.", { status: 401 });

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const query = querySchema.safeParse(params);
  const common = commonSchema.safeParse(params);
  if (!query.success || !common.success) return new Response("Invalid report request.", { status: 400 });

  const period = parsePeriod(common.data.from, common.data.to, seasonStartYear());
  if (!period) return new Response("The period must be whole months of the current season.", { status: 400 });

  try {
    const viewer = access.viewer;
    const report =
      query.data.kind === "club"
        ? await getClubReport(viewer, query.data.club, query.data.squad, period)
        : query.data.kind === "athlete"
          ? await getAthleteReport(viewer, query.data.athlete, period)
          : await getFederationReport(viewer, period);

    const subject = report.kind === "club" ? [report.clubCode] : report.kind === "athlete" ? [report.name] : [];
    const name = fileName(report.kind, ...subject, period.from, ...(period.to === period.from ? [] : [period.to]));
    const pdf = await renderReport(report, { grid: common.data.grid, reasons: common.data.reasons });

    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${common.data.inline ? "inline" : "attachment"}; filename="${name}"`,
        // Personal data: never kept by shared caches.
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof ReportAccessError) return new Response(error.message, { status: 403 });
    throw error;
  }
}
