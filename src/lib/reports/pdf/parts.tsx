import { Image, Text, View } from "@react-pdf/renderer";
import { formatRate } from "@/lib/stats";
import { ink, MARK_CELL, styles } from "./theme";

type HeaderProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  /** Logo file to print, or null for a placeholder with `logoText`. */
  logo: string | null;
  /** Club code or federation initials for the logo placeholder. */
  logoText: string;
  periodLabel: string;
  periodDetail: string;
  createdOn: string;
  createdBy: string;
};

/** Report header, with the club's (or federation's) logo, or a placeholder square. */
export function ReportHeader(props: HeaderProps) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 12, paddingBottom: 10, borderBottomWidth: 1.5, borderBottomColor: ink.text }}>
      {props.logo ? (
        // eslint-disable-next-line jsx-a11y/alt-text -- a PDF image, not an HTML <img>: it takes no alt text
        <Image src={props.logo} style={{ width: 44, height: 44 }} />
      ) : (
        <View
          style={{ width: 44, height: 44, borderRadius: 6, borderWidth: 1, borderColor: ink.rule, alignItems: "center", justifyContent: "center" }}
        >
          <Text style={{ fontSize: 8, fontWeight: 700, color: ink.muted }}>{props.logoText}</Text>
        </View>
      )}
      {/* Shrinks and wraps, so a long subtitle never runs into the period column. */}
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 9, fontWeight: 600, letterSpacing: 0.8, color: ink.muted, textTransform: "uppercase" }}>{props.eyebrow}</Text>
        <Text style={{ fontSize: 24, fontWeight: 700, marginTop: 1 }}>{props.title}</Text>
        <Text style={{ fontSize: 10, color: ink.muted, marginTop: 2 }}>{props.subtitle}</Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 1.5, flexShrink: 0 }}>
        <Text style={{ fontSize: 13, fontWeight: 700 }}>{props.periodLabel}</Text>
        <Text style={{ fontSize: 9, color: ink.muted }}>{props.periodDetail}</Text>
        <Text style={{ fontSize: 9, color: ink.muted }}>
          Created {props.createdOn} by {props.createdBy}
        </Text>
      </View>
    </View>
  );
}

/** Definitions and page numbers, on every page. */
export function ReportFooter({ definitions }: { definitions: string }) {
  return (
    <View
      fixed
      style={{ position: "absolute", left: 40, right: 40, bottom: 24, flexDirection: "row", gap: 16, paddingTop: 6, borderTopWidth: 1, borderTopColor: ink.rule, fontSize: 8.5, color: ink.muted }}
    >
      <Text style={{ flex: 1 }}>{definitions}</Text>
      {/* A fixed width: text rendered per page is not measured with the layout. */}
      <Text style={{ width: 64, flexShrink: 0, textAlign: "right" }} render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  );
}

export const RATE_DEFINITION =
  "Attended includes lessons. Rate = attended ÷ (attended + absent); “Other” (competition, injury…) and days not recorded are left out.";

export type Kpi = { label: string; value: string; note: string };

export function KpiRow({ items }: { items: Kpi[] }) {
  return (
    <View style={{ flexDirection: "row", gap: 7, marginTop: 14 }}>
      {items.map((item) => (
        <View key={item.label} style={{ flex: 1, borderWidth: 1, borderColor: ink.rule, borderRadius: 6, padding: 8 }}>
          <Text style={{ fontSize: 9, color: ink.muted }}>{item.label}</Text>
          <Text style={{ fontSize: 19, fontWeight: 700, marginTop: 1 }}>{item.value}</Text>
          <Text style={{ fontSize: 8.5, color: ink.muted, marginTop: 1 }}>{item.note}</Text>
        </View>
      ))}
    </View>
  );
}

/** A rate as a short bar and a percentage; low rates in orange. */
export function RateBar({ rate, width = 60, low = false }: { rate: number | null; width?: number; low?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width, height: 6, borderRadius: 3, backgroundColor: ink.track }}>
        {rate !== null && (
          <View style={{ width: Math.max(width * rate, 2), height: 6, borderRadius: 3, backgroundColor: low ? ink.low : ink.primary }} />
        )}
      </View>
      <Text style={{ width: 28, textAlign: "right", fontWeight: low ? 700 : 400, color: low ? ink.lowText : ink.text }}>{formatRate(rate)}</Text>
    </View>
  );
}

export type Bar = { label: string; value: number; display: string };

/** Vertical bars on a 0–max scale. */
export function BarChart({ bars, max, maxLabel }: { bars: Bar[]; max: number; maxLabel: string }) {
  const height = 64;
  return (
    <View style={{ flexDirection: "row", gap: 6 }} wrap={false}>
      <View style={{ height, justifyContent: "space-between", alignItems: "flex-end", fontSize: 8.5, color: ink.muted }}>
        <Text>{maxLabel}</Text>
        <Text>0</Text>
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ height, flexDirection: "row", alignItems: "flex-end", gap: 4, borderBottomWidth: 1, borderBottomColor: ink.text, borderTopWidth: 0.75, borderTopColor: ink.rule, borderTopStyle: "dashed" }}>
          {bars.map((bar, index) => (
            <View key={index} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", height }}>
              <Text style={{ fontSize: 8, fontWeight: 600 }}>{bar.display}</Text>
              <View style={{ width: "100%", height: Math.max(((height - 12) * bar.value) / Math.max(max, 1), 1), backgroundColor: ink.primary, borderTopLeftRadius: 2, borderTopRightRadius: 2 }} />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: "row", gap: 4, marginTop: 2 }}>
          {bars.map((bar, index) => (
            <Text key={index} style={{ flex: 1, textAlign: "center", fontSize: 8.5, color: ink.muted }}>
              {bar.label}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

export function MarkLegend() {
  const items = [
    { key: "present", label: "Present" },
    { key: "lesson", label: "Lesson" },
    { key: "absent", label: "Absent" },
    { key: "other", label: "Other" },
  ] as const;
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      {items.map(({ key, label }) => (
        <View key={key} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <View style={{ width: 12, height: 12, borderRadius: 2, borderWidth: 0.75, borderColor: MARK_CELL[key].border, backgroundColor: MARK_CELL[key].background, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 7.5, fontWeight: 700, color: MARK_CELL[key].color }}>{MARK_CELL[key].symbol}</Text>
          </View>
          <Text style={{ fontSize: 8.5, color: ink.muted }}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

/** A table column: its share of the width and alignment. */
export type Column = { title: string; flex: number; align?: "left" | "right" };

export function TableHead({ columns }: { columns: Column[] }) {
  return (
    <View style={styles.headRow} wrap={false}>
      {columns.map((column) => (
        <Text key={column.title} style={{ flex: column.flex, textAlign: column.align ?? "right", paddingHorizontal: 3 }}>
          {column.title}
        </Text>
      ))}
    </View>
  );
}

export const cell = (column: Column) => ({ flex: column.flex, textAlign: column.align ?? "right", paddingHorizontal: 3 }) as const;
