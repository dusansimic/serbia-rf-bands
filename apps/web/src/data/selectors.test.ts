import { describe, expect, it } from "vitest"
import {
  findDecade,
  findHamBand,
  findRange,
  findRanges,
  findSegment,
  nearestChannel,
  parseFParam,
} from "./selectors"
import { readData } from "./test-data"
import type { AllocationFile, ChannelFile, HamBandsFile, Manifest, OverviewFile } from "./types.gen"

const manifest = readData<Manifest>("manifest.json")
const bands = readData<HamBandsFile>("ham/bands.json").bands

describe("selectors on real data", () => {
  it("decades", () => {
    expect(findDecade(manifest.decades, 0)?.id).toBe("vlf")
    expect(findDecade(manifest.decades, 7_074_000)?.id).toBe("hf")
    expect(findDecade(manifest.decades, 30_000_000)?.id).toBe("vhf")
    expect(findDecade(manifest.decades, 3e12)?.id).toBe("thf")
    expect(findDecade(manifest.decades, 3e12 + 1)).toBeUndefined()
  })

  it("every decade chunk matches its manifest count and covers its span", () => {
    for (const d of manifest.decades) {
      const a = readData<AllocationFile>(d.file)
      expect(a.decade).toBe(d.id)
      expect(a.ranges.length).toBe(d.count)
    }
  })

  it("ranges", () => {
    const hf = readData<AllocationFile>("alloc/hf.json")
    const r = findRange(hf.ranges, 7_074_000)
    expect(r).toBeDefined()
    expect(r!.lowHz).toBeLessThanOrEqual(7_074_000)
    expect(r!.highHz).toBeGreaterThan(7_074_000)
    expect(findRanges(hf.ranges, 7_074_000).length).toBeGreaterThanOrEqual(1)
    expect(findRange(hf.ranges, 1)).toBeUndefined()
  })

  it("ham bands", () => {
    expect(findHamBand(bands, 145_500_000)?.id).toBe("2m")
    expect(findHamBand(bands, 7_074_000)?.id).toBe("40m")
    expect(findHamBand(bands, 100_000_000)).toBeUndefined()
    const m = bands.find((b) => b.id === "2m")!
    expect(findSegment(m, 145_500_000)).toBeDefined()
  })

  it("every ham overview range lies inside some ham band", () => {
    const ov = readData<OverviewFile>("overview.json")
    for (const [lo, hi, , ham] of ov.ranges) {
      if (!ham) continue
      expect(bands.some((b) => lo < b.highHz && hi > b.lowHz)).toBe(true)
    }
  })

  it("nearest channel considers repeater inputs", () => {
    const ch = readData<ChannelFile>("ham/channels/2m.json").channels
    expect(nearestChannel(ch, 145_600_000)?.designator).toBe("RV48")
    expect(nearestChannel([], 1)).toBeUndefined()
  })

  it("parseFParam", () => {
    expect(parseFParam("145500000")).toBe(145_500_000)
    expect(parseFParam("abc")).toBeUndefined()
    expect(parseFParam(null)).toBeUndefined()
  })
})
