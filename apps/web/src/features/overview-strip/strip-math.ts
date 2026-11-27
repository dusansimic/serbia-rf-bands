import { MIN_HZ, hzToX } from "@/data/freq"
import type { DecadeInfo, HamBand, OverviewFile } from "@/data/types.gen"

export interface Run {
  x: number
  w: number
  group: OverviewFile["ranges"][number][2]
}

export interface HamTick {
  id: string
  x0: number
  x1: number
}

/** [x0, x1] of a decade on the log axis (the lowest decade starts at 3 kHz, not 0). */
export function decadeSpan(
  decade: Pick<DecadeInfo, "lowHz" | "highHz">,
  width: number,
): [number, number] {
  return [hzToX(Math.max(decade.lowHz, MIN_HZ), width), hzToX(decade.highHz, width)]
}

/**
 * Overview rows -> drawable runs on a log axis [lowHz, highHz], x in 0..width.
 * Rows are clipped to the axis; neighbouring rows of one group are merged.
 */
export function buildRuns(
  ranges: OverviewFile["ranges"],
  lowHz: number,
  highHz: number,
  width: number,
): Run[] {
  const lo = Math.max(lowHz, MIN_HZ)
  const x0 = hzToX(lo, width)
  const span = hzToX(highHz, width) - x0
  const out: Run[] = []
  for (const [a, b, group] of ranges) {
    if (b <= lo || a >= highHz) continue
    const xa = ((hzToX(Math.max(a, lo), width) - x0) / span) * width
    const xb = ((hzToX(Math.min(b, highHz), width) - x0) / span) * width
    const last = out[out.length - 1]
    if (last && last.group === group && Math.abs(last.x + last.w - xa) < 0.01) {
      last.w = xb - last.x
    } else {
      out.push({ x: xa, w: xb - xa, group })
    }
  }
  return out
}

/** Ham band ticks on the axis [lowHz, highHz]; bands outside are dropped, edges clipped. */
export function buildHamTicks(
  bands: Pick<HamBand, "id" | "lowHz" | "highHz">[],
  lowHz: number,
  highHz: number,
  width: number,
): HamTick[] {
  const lo = Math.max(lowHz, MIN_HZ)
  const x0 = hzToX(lo, width)
  const span = hzToX(highHz, width) - x0
  return bands
    .filter((b) => b.highHz > lo && b.lowHz < highHz)
    .map((b) => ({
      id: b.id,
      x0: ((hzToX(Math.max(b.lowHz, lo), width) - x0) / span) * width,
      x1: ((hzToX(Math.min(b.highHz, highHz), width) - x0) / span) * width,
    }))
}

/** Ham tick id within `tol` px of x (tick extents widened to a minimum 2 px), nearest first. */
export function hitHamTick(ticks: HamTick[], x: number, tol = 6): string | undefined {
  let best: string | undefined
  let bestD = Infinity
  for (const t of ticks) {
    const mid = (t.x0 + t.x1) / 2
    const half = Math.max((t.x1 - t.x0) / 2, 1)
    const d = Math.max(Math.abs(x - mid) - half, 0)
    if (d <= tol && d < bestD) {
      best = t.id
      bestD = d
    }
  }
  return best
}
