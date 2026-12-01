import { Document, Page, Text, View } from "@react-pdf/renderer";
import { formatDay } from "@/lib/dates";
import { LOW_ATTENDANCE_RATE } from "@/lib/reports/compute";
import { formatRate } from "@/lib/stats";
import type { ClubReport } from "@/server/reports";
import { BarChart, cell, KpiRow, RATE_DEFINITION, RateBar, ReportFooter, ReportHeader, TableHead, type Column } from "./parts";
import { logoPath } from "../logos";
import { ink, styles } from "./theme";

const COLUMNS: Column[] = [
  { title: "Athlete", flex: 3.2, align: "left" },
  { title: "Squad", flex: 1.6, align: "left" },
  { title: "Attended", flex: 1 },
  { title: "Lessons", flex: 1 },
  { title: "Absent", flex: 1 },
  { title: "Other", flex: 0.9 },
  { title: "Not rec.", flex: 1 },
  { title: "Rate", flex: 2.6, align: "left" },
];

const percentOf = (part: number, whole: number) => (whole === 0 ? "–" : `${Math.round((part / whole) * 100)}%`);

export function ClubReportDocument({ report }: { report: ClubReport }) {
  const { totals, period } = report;
  const oneMonth = period.months.length === 1;
  const subtitle = [
    report.squad ?? "Both squads",
    `${report.athleteCount} athletes`,
    report.coaches.length ? `Coaches ${report.coaches.join(", ")}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Document title={`Club report ${report.clubCode} – ${period.label}`} author={report.createdBy}>
      <Page size="A4" style={styles.page}>
        <ReportHeader
          eyebrow="Club attendance report"
          title={report.clubCode}
          subtitle={subtitle}
          logo={logoPath(report.clubCode)}
          logoText={report.clubCode}
          periodLabel={period.label}
          periodDetail={`${formatDay(period.first, { day: "numeric", month: "short" })} – ${formatDay(period.last, { day: "numeric", month: "short", year: "numeric" })} · ${report.days.length} training days`}
          createdOn={report.createdOn}
          createdBy={report.createdBy}
        />

        <KpiRow
          items={[
            { label: "Training days", value: String(report.days.length), note: `${report.fullyRecordedDays} fully recorded` },
            { label: "Attendance rate", value: formatRate(report.rate), note: "of recorded days" },
            { label: "Attended", value: String(totals.attended), note: "athlete-trainings" },
            { label: "Absences", value: String(totals.absent), note: `${totals.other} other reasons` },
            { label: "Lessons", value: String(totals.lessons), note: `${percentOf(totals.lessons, totals.attended)} of attendances` },
          ]}
        />

        <View style={styles.section} wrap={false}>
          {oneMonth ? (
            <>
              <Text style={styles.h2}>Athletes present per training day</Text>
              {report.attendedPerDay.length === 0 ? (
                <Text style={styles.note}>No attendance was recorded in this month.</Text>
              ) : (
                <BarChart
                  max={report.athleteCount}
                  maxLabel={String(report.athleteCount)}
                  bars={report.attendedPerDay.map(({ day, attended }) => ({ label: String(Number(day.slice(8))), value: attended, display: String(attended) }))}
                />
              )}
            </>
          ) : (
            <>
              <Text style={styles.h2}>Attendance rate per month</Text>
              <BarChart
                max={1}
                maxLabel="100%"
                bars={report.ratePerMonth.map((month) => ({ label: month.label, value: month.rate ?? 0, display: formatRate(month.rate) }))}
              />
            </>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.h2}>Per athlete</Text>
          <TableHead columns={COLUMNS} />
          {report.rows.map((row, index) => {
            const low = row.rate !== null && row.rate < LOW_ATTENDANCE_RATE;
            return (
              <View key={index} style={styles.row} wrap={false}>
                <Text style={cell(COLUMNS[0])}>
                  <Text style={{ fontWeight: 700 }}>{row.familyName}</Text> {row.givenName}
                </Text>
                <Text style={{ ...cell(COLUMNS[1]), color: ink.muted }}>{row.squad}</Text>
                <Text style={cell(COLUMNS[2])}>{row.counts.attended}</Text>
                <Text style={cell(COLUMNS[3])}>{row.counts.lessons}</Text>
                <Text style={cell(COLUMNS[4])}>{row.counts.absent}</Text>
                <Text style={cell(COLUMNS[5])}>{row.counts.other}</Text>
                <Text style={cell(COLUMNS[6])}>{row.notRecorded}</Text>
                <View style={{ flex: COLUMNS[7].flex, paddingLeft: 10 }}>
                  <RateBar rate={row.rate} low={low} />
                </View>
              </View>
            );
          })}
          {report.rows.length === 0 && <Text style={styles.note}>No athletes in this selection.</Text>}
          <Text style={styles.note}>Rates below {Math.round(LOW_ATTENDANCE_RATE * 100)}% are marked in orange.</Text>
        </View>

        <ReportFooter definitions={RATE_DEFINITION} />
      </Page>
    </Document>
  );
}
