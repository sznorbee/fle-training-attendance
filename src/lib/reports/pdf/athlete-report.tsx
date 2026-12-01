import { Document, Page, Text, View } from "@react-pdf/renderer";
import { daysInMonth, formatDay, isoDate } from "@/lib/dates";
import { formatRate } from "@/lib/stats";
import type { AthleteReport } from "@/server/reports";
import { cell, KpiRow, MarkLegend, RATE_DEFINITION, ReportFooter, ReportHeader, TableHead, type Column } from "./parts";
import { logoPath } from "../logos";
import { ink, MARK_CELL, styles } from "./theme";

const COLUMNS: Column[] = [
  { title: "Month", flex: 2.2, align: "left" },
  { title: "Attended", flex: 1 },
  { title: "Lessons", flex: 1 },
  { title: "Absent", flex: 1 },
  { title: "Other", flex: 1 },
  { title: "Rate", flex: 1 },
  { title: "Club average", flex: 1.4 },
];

type Options = { grid: boolean; reasons: boolean };

export function AthleteReportDocument({ report, options }: { report: AthleteReport; options: Options }) {
  const { totals, period } = report;
  const markByDay = new Map(report.marks.map((mark) => [mark.day, mark]));
  const subtitle = [report.clubCode, report.squad, report.coaches.length ? `Coach ${report.coaches.join(", ")}` : null]
    .filter(Boolean)
    .join(" · ");
  const lessonsShare = totals.attended === 0 ? "–" : `${Math.round((totals.lessons / totals.attended) * 100)}%`;

  return (
    <Document title={`Athlete report ${report.name} – ${period.label}`} author={report.createdBy}>
      <Page size="A4" style={styles.page}>
        <ReportHeader
          eyebrow="Athlete attendance report"
          title={report.name}
          subtitle={subtitle}
          logo={logoPath(report.clubCode)}
          logoText={report.clubCode ?? "LOGO"}
          periodLabel={period.label}
          periodDetail={`${period.months.length} ${period.months.length === 1 ? "month" : "months"} · ${formatDay(period.first, { day: "numeric", month: "short" })} – ${formatDay(period.last, { day: "numeric", month: "short" })}`}
          createdOn={report.createdOn}
          createdBy={report.createdBy}
        />

        <KpiRow
          items={[
            { label: "Attended", value: String(totals.attended), note: "trainings" },
            { label: "Absences", value: String(totals.absent), note: "recorded" },
            { label: "Attendance rate", value: formatRate(report.rate), note: report.clubRate === null ? "no club average" : `club average ${formatRate(report.clubRate)}` },
            { label: "Lessons", value: String(totals.lessons), note: `${lessonsShare} of attendances` },
            { label: "Other", value: String(totals.other), note: "competition, illness…" },
          ]}
        />

        <View style={styles.section}>
          <Text style={styles.h2}>Month by month</Text>
          <TableHead columns={COLUMNS} />
          {report.months.map((month) => (
            <View key={month.key} style={styles.row} wrap={false}>
              <Text style={{ ...cell(COLUMNS[0]), fontWeight: 600 }}>{month.label}</Text>
              <Text style={cell(COLUMNS[1])}>{month.counts.attended}</Text>
              <Text style={cell(COLUMNS[2])}>{month.counts.lessons}</Text>
              <Text style={cell(COLUMNS[3])}>{month.counts.absent}</Text>
              <Text style={cell(COLUMNS[4])}>{month.counts.other}</Text>
              <Text style={{ ...cell(COLUMNS[5]), fontWeight: 700 }}>{formatRate(month.rate)}</Text>
              <Text style={{ ...cell(COLUMNS[6]), color: ink.muted }}>{formatRate(month.clubRate)}</Text>
            </View>
          ))}
          {report.months.length > 1 && (
            <View style={styles.totalRow} wrap={false}>
              <Text style={cell(COLUMNS[0])}>Total</Text>
              <Text style={cell(COLUMNS[1])}>{totals.attended}</Text>
              <Text style={cell(COLUMNS[2])}>{totals.lessons}</Text>
              <Text style={cell(COLUMNS[3])}>{totals.absent}</Text>
              <Text style={cell(COLUMNS[4])}>{totals.other}</Text>
              <Text style={cell(COLUMNS[5])}>{formatRate(report.rate)}</Text>
              <Text style={{ ...cell(COLUMNS[6]), fontWeight: 400, color: ink.muted }}>{formatRate(report.clubRate)}</Text>
            </View>
          )}
        </View>

        {options.grid && (
          <View style={styles.section}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <Text style={{ ...styles.h2, marginBottom: 0 }}>Day by day</Text>
              <MarkLegend />
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
              {period.months.map((month) => (
                <MonthCalendar key={month.key} year={month.year} month={month.month} markByDay={markByDay} />
              ))}
            </View>
          </View>
        )}

        {options.reasons && (
          <View style={styles.section}>
            <Text style={styles.h2}>Other reasons</Text>
            {report.reasons.length === 0 ? (
              <Text style={styles.note}>No other reasons were recorded in this period.</Text>
            ) : (
              report.reasons.map((reason) => (
                <View key={reason.day} style={{ ...styles.row, width: "65%" }} wrap={false}>
                  <Text style={{ width: 120, paddingHorizontal: 3 }}>{formatDay(reason.day, { weekday: "short", day: "numeric", month: "long" })}</Text>
                  <Text style={{ flex: 1 }}>{reason.note}</Text>
                </View>
              ))
            )}
          </View>
        )}

        <ReportFooter definitions={`${RATE_DEFINITION} Club average: all athletes of the club in the same months.`} />
      </Page>
    </Document>
  );
}

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const CELL = 21;
const GAP = 2;

function MonthCalendar({ year, month, markByDay }: { year: number; month: number; markByDay: Map<string, { status: string }> }) {
  const first = isoDate(year, month, 1);
  const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7; // Monday first
  const cells: Array<number | null> = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth(year, month) }, (_, i) => i + 1),
  ];
  const width = 7 * CELL + 6 * GAP;

  return (
    <View style={{ width }} wrap={false}>
      <Text style={{ fontSize: 10, fontWeight: 600, marginBottom: 4 }}>{formatDay(first, { month: "long", year: "numeric" })}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
        {WEEKDAYS.map((weekday, index) => (
          <Text key={`w${index}`} style={{ width: CELL, textAlign: "center", fontSize: 8, color: ink.muted }}>
            {weekday}
          </Text>
        ))}
        {cells.map((day, index) => {
          if (day === null) return <View key={`b${index}`} style={{ width: CELL, height: CELL }} />;
          const mark = markByDay.get(isoDate(year, month, day));
          const look = mark && mark.status in MARK_CELL ? MARK_CELL[mark.status as keyof typeof MARK_CELL] : null;
          return (
            <View
              key={day}
              style={{
                width: CELL,
                height: CELL,
                borderRadius: 3,
                borderWidth: 0.75,
                borderColor: look?.border ?? ink.hairline,
                backgroundColor: look?.background ?? "#ffffff",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 6, color: look?.color ?? ink.muted }}>{day}</Text>
              {look && <Text style={{ fontSize: 8.5, fontWeight: 700, color: look.color }}>{look.symbol}</Text>}
            </View>
          );
        })}
      </View>
    </View>
  );
}
