import { describe, expect, it } from "vitest"
import { hamParamFor, parseHamParam } from "./view-params"

describe("ham param", () => {
  it("falls back to the persisted default and lets the URL override it", () => {
    expect(parseHamParam(null, false)).toBe(false)
    expect(parseHamParam(null, true)).toBe(true)
    expect(parseHamParam("1", false)).toBe(true)
    expect(parseHamParam("0", true)).toBe(false)
  })

  it("omits the param when it equals the default", () => {
    expect(hamParamFor(false, false)).toBeNull()
    expect(hamParamFor(true, false)).toBe("1")
    expect(hamParamFor(false, true)).toBe("0")
  })
})
