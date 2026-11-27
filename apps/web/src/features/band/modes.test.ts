import { describe, expect, it } from "vitest"
import { readData } from "@/data/test-data"
import type { HamBandsFile } from "@/data/types.gen"
import { FAMILIES, FAMILY_COLOR, modeFamily } from "./modes"

describe("modeFamily", () => {
  it.each([
    [["cw"], "cw"],
    [["cw", "narrow"], "cw"],
    [["narrow", "digital"], "narrowDigital"],
    [["mgm", "cw"], "narrowDigital"],
    [["all", "ssb"], "ssb"],
    [["ssb", "cw", "mgm"], "ssb"],
    [["all"], "all"],
    [["all", "digital"], "all"],
    [["fm", "dv", "simplex"], "fm"],
    [["fm"], "fm"],
    [["repeater_input"], "repeaterIn"],
    [["fm", "dv", "repeater_output"], "repeaterOut"],
    [["all", "satellite"], "satellite"],
    [["fm", "dv", "space"], "satellite"],
    [["beacon"], "beacon"],
    [["mgm", "cw", "beacon"], "beacon"],
    [["digital"], "digital"],
    [["digital", "atv"], "digital"],
    [["digital", "link"], "digital"],
    [["guard"], "guard"],
    [["cw", "digital", "fm", "atv", "ssb"], "all"],
  ] as const)("%j -> %s", (modes, family) => {
    expect(modeFamily(modes)).toBe(family)
  })

  it("has a distinct colour per family", () => {
    const colors = FAMILIES.map((f) => FAMILY_COLOR[f])
    expect(new Set(colors).size).toBe(FAMILIES.length)
  })

  it("classifies every real segment", () => {
    const { bands } = readData<HamBandsFile>("ham/bands.json")
    for (const b of bands)
      for (const s of b.segments) expect(FAMILIES).toContain(modeFamily(s.modes))
  })
})
