import type { StaticImageData } from "next/image";
import CEL from "@/assets/logos/CEL.png";
import FEDERATION from "@/assets/logos/FEDERATION.png";

/**
 * Logos shown in the app header, by club code; "FEDERATION" for the federation.
 * Static imports let Next.js serve each one resized for the screen.
 */
const LOGOS: Partial<Record<string, StaticImageData>> = { CEL, FEDERATION };

export function logoFor(name: string | null): StaticImageData | null {
  return (name && LOGOS[name.toUpperCase()]) || null;
}
