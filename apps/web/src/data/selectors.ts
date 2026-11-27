import type { AllocationRange, Channel, DecadeInfo, HamBand, Segment } from "./types.gen"

/** Decade [lowHz, highHz) containing hz; the last decade includes its upper edge. */
export function findDecade(decades: DecadeInfo[], hz: number): DecadeInfo | undefined {
  return decades.find(
    (d, i) => hz >= d.lowHz && (hz < d.highHz || (i === decades.length - 1 && hz === d.highHz)),
  )
}

/** All ranges whose [lowHz, highHz) contains hz (can be >1 if ranges overlap). */
export function findRanges(ranges: AllocationRange[], hz: number): AllocationRange[] {
  return ranges.filter((r) => hz >= r.lowHz && hz < r.highHz)
}

export function findRange(ranges: AllocationRange[], hz: number): AllocationRange | undefined {
  return findRanges(ranges, hz)[0]
}

/** Ham band whose [lowHz, highHz] contains hz (edges inclusive). */
export function findHamBand(bands: HamBand[], hz: number): HamBand | undefined {
  return bands.find((b) => hz >= b.lowHz && hz <= b.highHz)
}

export function findSegment(band: HamBand, hz: number): Segment | undefined {
  return band.segments.find((s) => hz >= s.lowHz && hz < s.highHz)
}

/** Channel whose output (or input) frequency is closest to hz. */
export function nearestChannel(channels: Channel[], hz: number): Channel | undefined {
  let best: Channel | undefined
  let bestD = Infinity
  for (const c of channels) {
    const d = Math.min(
      Math.abs(c.freqHz - hz),
      c.inputHz === undefined ? Infinity : Math.abs(c.inputHz - hz),
    )
    if (d < bestD) {
      best = c
      bestD = d
    }
  }
  return best
}

/** Parses `?f=` into integer Hz, or undefined. */
export function parseFParam(value: string | null): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined
  return Number(value)
}
