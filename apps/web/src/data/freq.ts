/** Frequency parsing, formatting and log-scale helpers. All frequencies are integer Hz. */

export const MIN_HZ = 3e3
export const MAX_HZ = 3e12

export type FreqQuery = { type: "freq"; hz: number; explicitUnit: boolean }

export type Query =
  | { type: "empty" }
  | { type: "invalid" }
  | FreqQuery
  /** Ham band id such as "2m", "70cm". `alt` = the frequency reading if no such band exists ("2m" = 2 MHz). */
  | { type: "band"; id: string; alt?: FreqQuery }
  /** Footnote id ("5.149", "SRB34AA", "ECA12"). `alt` = frequency reading for "5.149" if not a footnote. */
  | { type: "footnote"; id: string; alt?: FreqQuery }
  | { type: "decade"; id: string }
  /** Channel designator or legacy alias, normalised by {@link designatorKey}. */
  | { type: "designator"; key: string }

const UNIT: Record<string, number> = { k: 1e3, m: 1e6, g: 1e9, t: 1e12 }

/** Lowercases and strips zero padding of the number ("RU002" -> "ru2", "U000" -> "u0"). */
export function designatorKey(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/^([a-z]+)0+(\d)/, "$1$2")
}

function freqFromNumber(numStr: string, unit: string, hz: boolean): FreqQuery | undefined {
  const num = Number(numStr.replace(",", "."))
  if (!Number.isFinite(num)) return undefined
  let mult: number
  let explicitUnit = true
  if (unit) {
    mult = UNIT[unit]!
  } else if (hz) {
    mult = 1
  } else {
    explicitUnit = false
    const isInt = /^\d+$/.test(numStr)
    mult = isInt && num >= 1000 ? 1e3 : 1e6
  }
  return { type: "freq", hz: Math.round(num * mult), explicitUnit }
}

const FREQ_RE = /^(\d+(?:[.,]\d+)?)\s*([kmgt])?(hz)?$/i
const BAND_RE = /^(\d+(?:\.\d+)?)\s*(m|cm|mm)$/
const FOOTNOTE_ITU_RE = /^5\.\d+[a-z]{0,3}$/i
const FOOTNOTE_NAT_RE = /^(srb|eca)\d+[a-z]{0,3}$/i
const DECADE_RE = /^(vlf|lf|mf|hf|vhf|uhf|shf|ehf|thf)$/i
const DESIGNATOR_RE = /^[a-z]{1,3}\d+[a-z]?$/i

/** Pure interpretation of a search input per the spec's search table. */
export function parseQuery(input: string): Query {
  const s = input.trim()
  if (!s) return { type: "empty" }

  if (FOOTNOTE_NAT_RE.test(s)) return { type: "footnote", id: s.toUpperCase() }
  if (DECADE_RE.test(s)) return { type: "decade", id: s.toLowerCase() }

  const freqMatch = FREQ_RE.exec(s)
  const freq = freqMatch
    ? freqFromNumber(freqMatch[1]!, (freqMatch[2] ?? "").toLowerCase(), !!freqMatch[3])
    : undefined

  if (FOOTNOTE_ITU_RE.test(s)) return { type: "footnote", id: s.toUpperCase(), alt: freq }

  // Lowercase "m" with a number is a metre band ("2m", "40 m"); "2M" is 2 MHz.
  const band = BAND_RE.exec(s)
  if (band) return { type: "band", id: `${band[1]}${band[2]}`, alt: freq }

  if (freq) return freq
  if (DESIGNATOR_RE.test(s)) return { type: "designator", key: designatorKey(s) }
  return { type: "invalid" }
}

/** Value trimmed of trailing zeros, no exponent. */
function trim(n: number): string {
  return String(parseFloat(n.toFixed(9)))
}

const UNITS: [number, string][] = [
  [1e12, "THz"],
  [1e9, "GHz"],
  [1e6, "MHz"],
  [1e3, "kHz"],
  [1, "Hz"],
]

function unitFor(hz: number): [number, string] {
  return UNITS.find(([d]) => hz >= d) ?? UNITS[UNITS.length - 1]!
}

/** 145612500 -> "145.6125 MHz", 7000000 -> "7 MHz", 135700 -> "135.7 kHz". */
export function formatHz(hz: number): string {
  const [div, name] = unitFor(Math.abs(hz))
  return `${trim(hz / div)} ${name}`
}

/** Range with one shared unit chosen from its span: "7000–7200 kHz", "144–146 MHz". */
export function formatRangeHz(lowHz: number, highHz: number): string {
  const [div, name] = unitFor(Math.max(highHz - lowHz, 1))
  return `${trim(lowHz / div)}–${trim(highHz / div)} ${name}`
}

const LOG_MIN = Math.log10(MIN_HZ)
const LOG_SPAN = Math.log10(MAX_HZ) - LOG_MIN

/** Log-scale x position over 3 kHz–3 THz (values outside are clamped; 0 Hz maps to 0). */
export function hzToX(hz: number, width: number): number {
  const c = Math.min(Math.max(hz, MIN_HZ), MAX_HZ)
  return ((Math.log10(c) - LOG_MIN) / LOG_SPAN) * width
}

/** Inverse of {@link hzToX}, rounded to integer Hz. */
export function xToHz(x: number, width: number): number {
  const f = Math.min(Math.max(x / width, 0), 1)
  return Math.round(10 ** (LOG_MIN + f * LOG_SPAN))
}
