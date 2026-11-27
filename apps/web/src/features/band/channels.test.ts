import { describe, expect, it } from "vitest"
import { readData } from "@/data/test-data"
import type { ChannelFile } from "@/data/types.gen"
import { formatHz } from "@/data/freq"
import { buildViews, filterChannels, formatShift, kindCounts, linkOf, parseKind } from "./channels"

const m70 = buildViews(readData<ChannelFile>("ham/channels/70cm.json"))
const m2 = buildViews(readData<ChannelFile>("ham/channels/2m.json"))

describe("channel helpers", () => {
  it("parseKind falls back to all", () => {
    expect(parseKind("repeater")).toBe("repeater")
    expect(parseKind("bogus")).toBe("all")
    expect(parseKind(null)).toBe("all")
  })

  it("filters by kind and segment", () => {
    expect(filterChannels(m70, { kind: "all" })).toHaveLength(801)
    const rep = filterChannels(m70, { kind: "repeater" })
    expect(rep.every((v) => v.kind === "repeater")).toBe(true)
    expect(rep).toHaveLength(318)
    const dig = filterChannels(m70, { kind: "digital" })
    expect(dig).toHaveLength(94 + 16)
    const seg = "430025000-430400000"
    const inSeg = filterChannels(m70, { kind: "all", segmentId: seg })
    expect(inSeg.length).toBeGreaterThan(0)
    expect(inSeg.every((v) => v.segmentId === seg)).toBe(true)
    expect(filterChannels(m70, { kind: "spot", segmentId: seg })).toHaveLength(0)
  })

  it("counts per tab", () => {
    const c = kindCounts(m2)
    expect(c.all).toBe(55)
    expect(c.simplex).toBe(29)
    expect(c.repeater).toBe(18)
    expect(c.digital).toBe(6)
    expect(c.spot).toBe(2)
  })

  it("resolves RV48 pair and shift", () => {
    const v = m2.find((x) => x.designator === "RV48")!
    expect(formatHz(v.outputHz!)).toBe("145.6 MHz")
    expect(formatHz(v.inputHz!)).toBe("145 MHz")
    expect(formatShift(v.shiftHz!, formatHz)).toBe("−600 kHz")
    expect(v.legacy).toEqual(["R0"])
    expect(linkOf(v)).toEqual({ outputHz: 145600000, inputHz: 145000000 })
  })

  it("resolves 70 cm input cells against their output", () => {
    const cell = m70.find((x) => x.id === "U48")!
    expect(cell.isInputCell).toBe(true)
    const out = m70.find((x) => x.designator === "RU656")!
    expect(cell.outputHz).toBe(out.outputHz)
    expect(cell.inputHz).toBe(cell.channel.freqHz)
  })

  it("flags outside-range, unavailable and derived", () => {
    const ru684 = m70.find((x) => x.designator === "RU684")!
    expect(ru684.outsideRatel).toBe(true)
    expect(m70.some((x) => x.status === "unavailable")).toBe(true)
    expect(m70.find((x) => x.designator === "RU2")!.derived).toBe(false)
    expect(m2.find((x) => x.designator === "V20")!.derived).toBe(true)
    expect(m2.find((x) => x.designator === "RV48")!.derived).toBe(false)
  })

  it("formats positive shift", () => {
    expect(formatShift(1600000, formatHz)).toBe("+1.6 MHz")
  })
})
