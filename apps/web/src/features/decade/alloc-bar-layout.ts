import type { ScaleMode } from "@/store/prefs"

export interface Block {
  left: number
  width: number
}

interface R {
  lowHz: number
  highHz: number
}

/** Pixel layout of allocation blocks. Linear is clipped to the decade; widths have a minimum. */
export function layoutBlocks(
  ranges: R[],
  decade: R,
  width: number,
  mode: ScaleMode,
  minPx = 3,
): Block[] {
  const span = decade.highHz - decade.lowHz
  const n = Math.max(ranges.length, 1)
  return ranges.map((r, i) => {
    if (mode === "equal") {
      const w = width / n
      return { left: i * w, width: Math.max(w, minPx) }
    }
    const lo = Math.max(r.lowHz, decade.lowHz)
    const hi = Math.min(r.highHz, decade.highHz)
    const w = Math.max(((hi - lo) / span) * width, minPx)
    const left = Math.min(((lo - decade.lowHz) / span) * width, Math.max(width - w, 0))
    return { left, width: w }
  })
}

/** x (px) of frequency f in the bar, or undefined when f is not inside any block. */
export function frequencyX(
  ranges: R[],
  blocks: Block[],
  f: number,
  decade: R,
  width: number,
  mode: ScaleMode,
): number | undefined {
  if (mode === "linear") {
    if (f < decade.lowHz || f > decade.highHz) return undefined
    return ((f - decade.lowHz) / (decade.highHz - decade.lowHz)) * width
  }
  const i = ranges.findIndex((r) => f >= r.lowHz && f < r.highHz)
  const r = ranges[i]
  const b = blocks[i]
  if (!r || !b) return undefined
  return b.left + ((f - r.lowHz) / (r.highHz - r.lowHz)) * b.width
}
