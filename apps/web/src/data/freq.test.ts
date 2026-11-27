import { describe, expect, it } from "vitest"
import { formatHz, formatRangeHz, hzToX, parseQuery, xToHz, type Query } from "./freq"

const hz = (s: string) => {
  const q = parseQuery(s)
  if (q.type !== "freq") throw new Error(`not freq: ${s} -> ${q.type}`)
  return q.hz
}

describe("parseQuery frequencies", () => {
  it.each([
    ["145.500", 145_500_000],
    ["433.5M", 433_500_000],
    ["2.4G", 2_400_000_000],
    ["2.4 GHz", 2_400_000_000],
    ["7074", 7_074_000],
    ["14200", 14_200_000],
    ["145", 145_000_000],
    ["433", 433_000_000],
    ["999", 999_000_000],
    ["1000", 1_000_000],
    ["145,5", 145_500_000],
    ["135.7k", 135_700],
    ["135.7 kHz", 135_700],
    ["50Hz", 50],
    ["7M", 7_000_000],
  ])("%s -> %d Hz", (input, expected) => {
    expect(hz(input)).toBe(expected)
  })
})

describe("parseQuery other kinds", () => {
  it.each<[string, Partial<Query>]>([
    ["2m", { type: "band", id: "2m" }],
    ["70cm", { type: "band", id: "70cm" }],
    ["70 CM".toLowerCase(), { type: "band", id: "70cm" }],
    ["40 m", { type: "band", id: "40m" }],
    ["1.2cm", { type: "band", id: "1.2cm" }],
    ["RV48", { type: "designator", key: "rv48" }],
    ["R0", { type: "designator", key: "r0" }],
    ["RU2", { type: "designator", key: "ru2" }],
    ["RU002", { type: "designator", key: "ru2" }],
    ["u000", { type: "designator", key: "u0" }],
    ["5.149", { type: "footnote", id: "5.149" }],
    ["5.138A", { type: "footnote", id: "5.138A" }],
    ["SRB34AA", { type: "footnote", id: "SRB34AA" }],
    ["eca12", { type: "footnote", id: "ECA12" }],
    ["hf", { type: "decade", id: "hf" }],
    ["", { type: "empty" }],
    ["  ", { type: "empty" }],
    ["hello world", { type: "invalid" }],
  ])("%s", (input, expected) => {
    expect(parseQuery(input)).toMatchObject(expected)
  })

  it("keeps the frequency reading as fallback for ambiguous inputs", () => {
    expect(parseQuery("2m")).toMatchObject({ alt: { hz: 2_000_000 } })
    expect(parseQuery("5.149")).toMatchObject({ alt: { hz: 5_149_000 } })
    expect(parseQuery("2M")).toMatchObject({ type: "freq", hz: 2_000_000 })
  })
})

describe("formatHz", () => {
  it.each([
    [145_612_500, "145.6125 MHz"],
    [7_000_000, "7 MHz"],
    [2_400_000_000, "2.4 GHz"],
    [135_700, "135.7 kHz"],
    [500, "500 Hz"],
    [1_296_200_000, "1.2962 GHz"],
    [433_500_000, "433.5 MHz"],
    [3_000_000_000_000, "3 THz"],
    [430_012_500, "430.0125 MHz"],
  ])("%d -> %s", (input, expected) => {
    expect(formatHz(input)).toBe(expected)
  })
  it("formats ranges with a shared unit", () => {
    expect(formatRangeHz(7_000_000, 7_200_000)).toBe("7000–7200 kHz")
    expect(formatRangeHz(144_000_000, 146_000_000)).toBe("144–146 MHz")
  })
})

describe("log scale", () => {
  it("maps endpoints and clamps", () => {
    expect(hzToX(3e3, 1000)).toBeCloseTo(0)
    expect(hzToX(3e12, 1000)).toBeCloseTo(1000)
    expect(hzToX(0, 1000)).toBe(0)
    expect(hzToX(1e15, 1000)).toBeCloseTo(1000)
  })
  it("is monotonic and round-trips", () => {
    expect(hzToX(7e6, 1000)).toBeGreaterThan(hzToX(145e6, 1000) - 1000)
    expect(hzToX(7e6, 1000)).toBeLessThan(hzToX(145e6, 1000))
    for (const f of [3e3, 135_700, 7_074_000, 145_500_000, 2.4e9, 3e12]) {
      expect(xToHz(hzToX(f, 1200), 1200) / f).toBeCloseTo(1, 6)
    }
  })
})
