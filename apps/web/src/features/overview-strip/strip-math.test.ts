import { describe, expect, it } from "vitest"
import { MAX_HZ, MIN_HZ } from "@/data/freq"
import { buildHamTicks, buildRuns, decadeSpan, hitHamTick } from "./strip-math"

describe("strip math", () => {
  it("decade spans cover the axis; lowest decade starts at 3 kHz", () => {
    expect(decadeSpan({ lowHz: 0, highHz: 3e4 }, 900)[0]).toBe(0)
    const [a, b] = decadeSpan({ lowHz: 3e11, highHz: MAX_HZ }, 900)
    expect(b).toBeCloseTo(900)
    expect(b - a).toBeCloseTo(100)
  })

  it("buildRuns merges neighbours of the same group and clips to the axis", () => {
    const runs = buildRuns(
      [
        [0, 5e3, "fixed", false],
        [5e3, 1e4, "fixed", false],
        [1e4, 3e4, "mobile", false],
        [3e4, 1e5, "mobile", false],
      ],
      0,
      3e4,
      100,
    )
    expect(runs.map((r) => r.group)).toEqual(["fixed", "mobile"])
    expect(runs[0]!.x).toBeCloseTo(0)
    expect(runs[1]!.x + runs[1]!.w).toBeCloseTo(100)
  })

  it("buildHamTicks drops bands outside and clips edges", () => {
    const ticks = buildHamTicks(
      [
        { id: "a", lowHz: 1e6, highHz: 2e6 },
        { id: "b", lowHz: 2.9e7, highHz: 3.1e7 },
      ],
      MIN_HZ,
      3e7,
      900,
    )
    expect(ticks.map((t) => t.id)).toEqual(["a", "b"])
    expect(ticks[1]!.x1).toBeCloseTo(900)
  })

  it("hitHamTick uses a 6 px tolerance and prefers the nearest", () => {
    const ticks = [
      { id: "a", x0: 100, x1: 102 },
      { id: "b", x0: 110, x1: 111 },
    ]
    expect(hitHamTick(ticks, 101)).toBe("a")
    expect(hitHamTick(ticks, 103)).toBe("a")
    expect(hitHamTick(ticks, 108.5)).toBe("b")
    expect(hitHamTick(ticks, 130)).toBeUndefined()
  })
})
