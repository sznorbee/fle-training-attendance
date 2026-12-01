import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";

const LOGO_DIR = path.join(process.cwd(), "src/lib/reports/logos");

/** The logo file for a club code ("CEL") or "FEDERATION", if one has been added. */
export function logoPath(name: string | null): string | null {
  if (!name || !/^[A-Z0-9_-]+$/i.test(name)) return null;
  const file = path.join(LOGO_DIR, `${name.toUpperCase()}.png`);
  return existsSync(file) ? file : null;
}
