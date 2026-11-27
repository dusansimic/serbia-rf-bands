import { describe, expect, it } from "vitest"
import { frequencyX, layoutBlocks } from "./alloc-bar-layout"

const decade = { lowHz: 0, highHz: 1000 }
const ranges = [
  { lowHz: 0, highHz: 500 },
  { lowHz: 500, highHz: 502 },
  { lowHz: 502, highHz: 1000 },
]

describe("layoutBlocks", () => {
  it("linear: proportional with a 3 px minimum", () => {
    const b = layoutBlocks(ranges, decade, 1000, "linear")
    expect(b[0]).toEqual({ left: 0, width: 500 })
    expect(b[1]!.width).toBe(3)
    expect(b[1]!.left).toBe(500)
    expect(b[2]!.left).toBeCloseTo(502)
  })
  it("linear: last tiny block stays inside the bar", () => {
    const b = layoutBlocks([{ lowHz: 999, highHz: 1000 }], decade, 1000, "linear")
    expect(b[0]!.left + b[0]!.width).toBeLessThanOrEqual(1000)
  })
  it("linear: clips straddling rows to the decade", () => {
    const b = layoutBlocks([{ lowHz: -100, highHz: 100 }], decade, 1000, "linear")
    expect(b[0]).toEqual({ left: 0, width: 100 })
  })
  it("equal: same width for each block", () => {
    const b = layoutBlocks(ranges, decade, 900, "equal")
    expect(b.map((x) => x.width)).toEqual([300, 300, 300])
    expect(b[2]!.left).toBe(600)
  })
})

describe("frequencyX", () => {
  it("maps in both modes", () => {
    const blocks = layoutBlocks(ranges, decade, 900, "equal")
    expect(frequencyX(ranges, blocks, 250, decade, 900, "linear")).toBeCloseTo(225)
    expect(frequencyX(ranges, blocks, 250, decade, 900, "equal")).toBeCloseTo(150)
    expect(frequencyX(ranges, blocks, 5000, decade, 900, "linear")).toBeUndefined()
  })
})
