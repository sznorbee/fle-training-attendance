import "server-only";
import { renderToBuffer } from "@react-pdf/renderer";
import type { AthleteReport, ClubReport, FederationReport } from "@/server/reports";
import { AthleteReportDocument } from "./pdf/athlete-report";
import { ClubReportDocument } from "./pdf/club-report";
import { FederationReportDocument } from "./pdf/federation-report";

export type RenderOptions = { grid: boolean; reasons: boolean };

/** Renders a report to PDF bytes. */
export function renderReport(report: ClubReport | AthleteReport | FederationReport, options: RenderOptions): Promise<Buffer> {
  switch (report.kind) {
    case "club":
      return renderToBuffer(<ClubReportDocument report={report} />);
    case "athlete":
      return renderToBuffer(<AthleteReportDocument report={report} options={options} />);
    case "federation":
      return renderToBuffer(<FederationReportDocument report={report} />);
  }
}
