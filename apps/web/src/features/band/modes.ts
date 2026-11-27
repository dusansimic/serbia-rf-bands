import type { Segment } from "@/data/types.gen"

export type Mode = Segment["modes"][number]

export type ModeFamily =
  | "cw"
  | "narrowDigital"
  | "ssb"
  | "all"
  | "fm"
  | "repeaterIn"
  | "repeaterOut"
  | "satellite"
  | "beacon"
  | "digital"
  | "guard"

/** Display order of the legend. */
export const FAMILIES: readonly ModeFamily[] = [
  "cw",
  "narrowDigital",
  "ssb",
  "all",
  "fm",
  "repeaterIn",
  "repeaterOut",
  "satellite",
  "beacon",
  "digital",
  "guard",
]

/** Colour carries meaning here: one hue per mode family (readable on black). */
export const FAMILY_COLOR: Record<ModeFamily, string> = {
  cw: "#34d399",
  narrowDigital: "#a78bfa",
  ssb: "#38bdf8",
  all: "#64748b",
  fm: "#fb923c",
  repeaterIn: "#14b8a6",
  repeaterOut: "#f472b6",
  satellite: "#a3e635",
  beacon: "#fbbf24",
  digital: "#d946ef",
  guard: "#3f3f46",
}

/** Derives the single display family of a segment from its mode list (first matching rule wins). */
export function modeFamily(modes: readonly Mode[]): ModeFamily {
  const has = (m: Mode) => modes.includes(m)
  if (has("guard")) return "guard"
  if (has("repeater_input")) return "repeaterIn"
  if (has("repeater_output")) return "repeaterOut"
  if (has("beacon") && !has("ssb")) return "beacon"
  if (has("satellite") || has("space")) return "satellite"
  if (modes.length >= 4) return "all"
  if (has("ssb")) return "ssb"
  if (has("all")) return "all"
  if (has("mgm") || (has("narrow") && !has("cw"))) return "narrowDigital"
  if (has("cw") && has("digital")) return "narrowDigital"
  if (has("cw")) return "cw"
  if (has("fm") || has("am") || has("simplex")) return "fm"
  return "digital"
}

export function familyColor(modes: readonly Mode[]): string {
  return FAMILY_COLOR[modeFamily(modes)]
}
