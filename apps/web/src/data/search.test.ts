import { describe, expect, it } from "vitest"
import { search } from "./search"
import { realSearchData } from "./test-data"

const d = realSearchData()
const run = (q: string) => search(q, d)

describe("search table (real data)", () => {
  it.each([
    ["145.500", "/band/2m?f=145500000"],
    ["433.5M", "/band/70cm?f=433500000"],
    ["433.5m", "/band/70cm?f=433500000"],
    ["7074", "/band/40m?f=7074000"],
    ["14200", "/band/20m?f=14200000"],
    ["145", "/band/2m?f=145000000"],
    ["433", "/band/70cm?f=433000000"],
    ["2m", "/band/2m"],
    ["70cm", "/band/70cm"],
    ["40 m", "/band/40m"],
  ])("%s -> %s", async (q, href) => {
    const r = await run(q)
    expect(r).toHaveLength(1)
    expect(r[0]!.href).toBe(href)
  })

  it("2.4G is inside the 13 cm ham band, route has f", async () => {
    const r = await run("2.4G")
    expect(r).toHaveLength(1)
    expect(r[0]!.href).toBe("/band/13cm?f=2400000000")
  })

  it("frequency outside ham bands goes to decade route", async () => {
    const r = await run("100M")
    expect(r.map((x) => x.href)).toEqual(["/d/vhf?f=100000000"])
    expect((await run("1G"))[0]!.href).toBe("/d/uhf?f=1000000000")
  })

  it("RV48 -> 2m", async () => {
    const r = await run("RV48")
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ kind: "channel", href: "/band/2m?f=145600000" })
  })

  it("R0 legacy alias -> 2m 145.6 MHz", async () => {
    const r = await run("R0")
    expect(r.map((x) => x.href)).toContain("/band/2m?f=145600000")
  })

  it("RU2 is ambiguous (designator and legacy alias)", async () => {
    const r = await run("RU2")
    expect(r.length).toBeGreaterThanOrEqual(2)
    expect(r.map((x) => x.href)).toEqual(
      expect.arrayContaining(["/band/70cm?f=430025000", "/band/70cm?f=434650000"]),
    )
  })

  it("zero-padded designators match", async () => {
    const r = await run("RU002")
    expect(r.map((x) => x.href)).toContain("/band/70cm?f=430025000")
  })

  it("footnotes resolve against on-demand footnote files", async () => {
    expect(await run("5.149")).toEqual([
      expect.objectContaining({ kind: "footnote", href: "?fn=5.149" }),
    ])
    expect(await run("SRB34AA")).toEqual([
      expect.objectContaining({ kind: "footnote", href: "?fn=SRB34AA" }),
    ])
  })

  it("unknown footnote falls back to frequency; band-like falls back too", async () => {
    expect((await run("5.35"))[0]!.href).toContain("f=5350000")
    expect((await run("7m"))[0]!.href).toContain("f=7000000")
    expect(await run("SRB9999")).toEqual([])
  })

  it("empty / invalid / out of range give nothing", async () => {
    expect(await run("")).toEqual([])
    expect(await run("xyz")).toEqual([])
    expect(await run("9999T")).toEqual([])
  })

  it("decade ids", async () => {
    expect((await run("hf"))[0]!.href).toBe("/d/hf")
  })
})
