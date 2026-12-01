import path from "node:path";
import { Font, StyleSheet } from "@react-pdf/renderer";

/** Colours of the app's light theme; reports are always printed light. */
export const ink = {
  text: "#14213d",
  muted: "#4b5563",
  rule: "#d5dae3",
  hairline: "#e3e7ee",
  track: "#eef1f5",
  primary: "#1d4ed8",
  low: "#ea580c",
  lowText: "#9a3412",
};

export const MARK_CELL = {
  present: { symbol: "1", background: "#dbeafe", border: "#bfdbfe", color: "#1e3a8a" },
  lesson: { symbol: "2", background: "#14213d", border: "#14213d", color: "#ffffff" },
  absent: { symbol: "0", background: "#fff7ed", border: "#ea580c", color: "#7c2d12" },
  other: { symbol: "*", background: "#f1f5f9", border: "#94a3b8", color: "#334155" },
} as const;

// Geist (SIL Open Font License, see fonts/OFL-LICENSE.txt) covers the accented
// names in the rosters, which the PDF standard fonts cannot print.
const fontFile = (name: string) => path.join(process.cwd(), "src/lib/reports/fonts", name);
Font.register({
  family: "Geist",
  fonts: [
    { src: fontFile("Geist-Regular.ttf"), fontWeight: 400 },
    { src: fontFile("Geist-SemiBold.ttf"), fontWeight: 600 },
    { src: fontFile("Geist-Bold.ttf"), fontWeight: 700 },
  ],
});
// Never break names or words with hyphens.
Font.registerHyphenationCallback((word) => [word]);

export const styles = StyleSheet.create({
  page: { paddingTop: 36, paddingHorizontal: 40, paddingBottom: 56, fontFamily: "Geist", fontSize: 10, color: ink.text },
  section: { marginTop: 16 },
  h2: { fontSize: 11, fontWeight: 600, marginBottom: 6 },
  note: { fontSize: 9, color: ink.muted, marginTop: 4 },
  // tables
  headRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: ink.text, paddingVertical: 4, color: ink.muted, fontSize: 9, fontWeight: 600 },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: ink.hairline, paddingVertical: 3.5, alignItems: "center" },
  totalRow: { flexDirection: "row", borderTopWidth: 1, borderTopColor: ink.text, paddingVertical: 4, fontWeight: 700 },
  num: { textAlign: "right" },
});
