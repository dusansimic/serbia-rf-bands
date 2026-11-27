import { describe, expect, it } from "vitest"
import { readData } from "@/data/test-data"
import type { AllocationFile, Manifest } from "@/data/types.gen"
import en from "@/i18n/en"
import {
  groupColor,
  groupOf,
  matchesFilters,
  rangeAriaLabel,
  rangeFootnoteIds,
  rangeLicensing,
} from "./groups"
import { stripeStyle } from "./stripes"
import { parseScaleParam, parseSvcParam, patchParams, serializeSvc } from "./view-params"

const manifest = readData<Manifest>("manifest.json")
const vhf = readData<AllocationFile>("alloc/vhf.json")
const twoMetres = vhf.ranges.find((r) => r.lowHz === 144e6 && r.highHz === 146e6)!

describe("service groups", () => {
  it("maps services to groups and colours from the manifest", () => {
    expect(groupOf(manifest, "amateur-satellite")).toBe("amateur")
    expect(groupOf(manifest, "nonexistent")).toBe("unallocated")
    expect(groupColor(manifest, "amateur")).toBe(manifest.groups.amateur!.color)
  })

  it("builds the aria label for a range", () => {
    expect(rangeAriaLabel(manifest, twoMetres, "en", en)).toBe(
      "144–146 MHz: Amateur-satellite primary, Amateur primary",
    )
  })

  it("filters by group and primary status", () => {
    const none = { svc: new Set<never>(), primary: false }
    expect(matchesFilters(manifest, twoMetres, none)).toBe(true)
    expect(matchesFilters(manifest, twoMetres, { svc: new Set(["amateur"]), primary: true })).toBe(
      true,
    )
    expect(
      matchesFilters(manifest, twoMetres, { svc: new Set(["broadcasting"]), primary: false }),
    ).toBe(false)
  })

  it("collects footnotes and licensing without duplicates", () => {
    const ids = rangeFootnoteIds(twoMetres)
    expect(new Set(ids).size).toBe(ids.length)
    const lic = rangeLicensing(twoMetres)
    expect(new Set(lic).size).toBe(lic.length)
  })

  it("renders secondary stripes lighter with a hatch", () => {
    expect(stripeStyle("#fff", true)).toEqual({ backgroundColor: "#fff" })
    const s = stripeStyle("#fff", false)
    expect(s.backgroundColor).toContain("40%")
    expect(String(s.backgroundImage)).toContain("repeating-linear-gradient")
  })
})

describe("view params", () => {
  it("parses ?svc dropping unknown groups", () => {
    expect([...parseSvcParam("amateur,bogus,fixed")]).toEqual(["amateur", "fixed"])
    expect(parseSvcParam(null).size).toBe(0)
    expect(serializeSvc(new Set(["fixed", "mobile"]))).toBe("fixed,mobile")
    expect(serializeSvc(new Set())).toBeNull()
  })
  it("parses ?scale", () => {
    expect(parseScaleParam("equal")).toBe("equal")
    expect(parseScaleParam("x")).toBeUndefined()
  })
  it("patches params, preserving others and removing null", () => {
    const next = patchParams(new URLSearchParams("f=1&ham=1"), { ham: null, primary: "1" })
    expect(next.toString()).toBe("f=1&primary=1")
  })
})
