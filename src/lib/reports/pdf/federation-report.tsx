import { Document, Page, Text, View } from "@react-pdf/renderer";
import { formatDay } from "@/lib/dates";
import { LOW_RECORDED_SHARE } from "@/lib/reports/compute";
import { formatRate } from "@/lib/stats";
import type { FederationReport } from "@/server/reports";
import { cell, KpiRow, RATE_DEFINITION, RateBar, ReportFooter, ReportHeader, TableHead, type Column } from "./parts";
import { logoPath } from "../logos";
import { ink, styles } from "./theme";

const CLUB_COLUMNS: Column[] = [
  { title: "Club", flex: 1.6, align: "left" },
  { title: "Athletes", flex: 1 },
  { title: "Training days", flex: 1.3 },
  { title: "Recorded", flex: 1.1 },
  { title: "Lessons", flex: 1 },
  { title: "Attendance rate", flex: 3, align: "left" },
];

export function FederationReportDocument({ report }: { report: FederationReport }) {
  const { period, totals } = report;
  const monthColumns: Column[] = [
    { title: "Squad", flex: 2.4, align: "left" },
    ...report.monthLabels.map((label) => ({ title: label, flex: 1 })),
    { title: period.months.length === 1 ? "Total" : "Period", flex: 1.2 },
  ];
  const lessonsShare = totals.attended === 0 ? "–" : `${Math.round((totals.lessons / totals.attended) * 100)}%`;

  return (
    <Document title={`Federation overview – ${period.label}`} author={report.createdBy}>
      <Page size="A4" style={styles.page}>
        <ReportHeader
          eyebrow="Federation overview"
          title="All clubs"
          subtitle={`${report.squadCount} squads · ${report.clubs.length} clubs · ${report.athleteCount} athletes`}
          logo={logoPath("FEDERATION")}
          logoText="FED"
          periodLabel={period.label}
          periodDetail={`${formatDay(period.first, { day: "numeric", month: "short" })} – ${formatDay(period.last, { day: "numeric", month: "short", year: "numeric" })}`}
          createdOn={report.createdOn}
          createdBy={report.createdBy}
        />

        <KpiRow
          items={[
            { label: "Athletes", value: String(report.athleteCount), note: `in ${report.squadCount} squads` },
            { label: "Attendance rate", value: formatRate(report.rate), note: "all clubs" },
            { label: "Lessons", value: String(totals.lessons), note: `${lessonsShare} of attendances` },
            { label: "Recorded", value: formatRate(report.recordedShare), note: "of athlete-training days" },
          ]}
        />

        <View style={styles.section}>
          <Text style={styles.h2}>Clubs compared</Text>
          <TableHead columns={CLUB_COLUMNS} />
          {report.clubs.map((club) => {
            const lowRecorded = club.recordedShare !== null && club.recordedShare < LOW_RECORDED_SHARE;
            return (
              <View key={club.code} style={styles.row} wrap={false}>
                <Text style={{ ...cell(CLUB_COLUMNS[0]), fontWeight: 700 }}>{club.code}</Text>
                <Text style={cell(CLUB_COLUMNS[1])}>{club.athletes}</Text>
                <Text style={cell(CLUB_COLUMNS[2])}>{club.days}</Text>
                <Text style={{ ...cell(CLUB_COLUMNS[3]), color: lowRecorded ? ink.lowText : ink.text, fontWeight: lowRecorded ? 700 : 400 }}>
                  {formatRate(club.recordedShare)}
                </Text>
                <Text style={cell(CLUB_COLUMNS[4])}>{club.lessons}</Text>
                <View style={{ flex: CLUB_COLUMNS[5].flex, paddingLeft: 10 }}>
                  <RateBar rate={club.rate} width={120} />
                </View>
              </View>
            );
          })}
          <Text style={styles.note}>
            “Recorded” = share of athlete-training days with a mark. Below {Math.round(LOW_RECORDED_SHARE * 100)}% (orange) the
            club’s rate is less reliable.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.h2}>Attendance rate by month</Text>
          <TableHead columns={monthColumns} />
          {report.squads.map((squad) => (
            <View key={squad.name} style={styles.row} wrap={false}>
              <Text style={{ ...cell(monthColumns[0]), fontWeight: 600 }}>{squad.name}</Text>
              {squad.perMonth.map((rate, index) => (
                <Text key={index} style={cell(monthColumns[index + 1])}>
                  {formatRate(rate)}
                </Text>
              ))}
              <Text style={{ ...cell(monthColumns.at(-1)!), fontWeight: 700 }}>{formatRate(squad.total)}</Text>
            </View>
          ))}
          <View style={styles.totalRow} wrap={false}>
            <Text style={cell(monthColumns[0])}>All</Text>
            {report.allPerMonth.map((rate, index) => (
              <Text key={index} style={cell(monthColumns[index + 1])}>
                {formatRate(rate)}
              </Text>
            ))}
            <Text style={cell(monthColumns.at(-1)!)}>{formatRate(report.rate)}</Text>
          </View>
        </View>

        <ReportFooter definitions={`${RATE_DEFINITION} Training days = days on which the club recorded attendance.`} />
      </Page>
    </Document>
  );
}
