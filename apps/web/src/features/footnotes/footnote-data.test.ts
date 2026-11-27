import { describe, expect, it } from "vitest"
import { footnoteKind } from "./footnote-data"

describe("footnoteKind", () => {
  it("maps ids to file kinds", () => {
    expect(footnoteKind("5.149")).toBe("itu")
    expect(footnoteKind("5.138A")).toBe("itu")
    expect(footnoteKind("ECA12")).toBe("eca")
    expect(footnoteKind("SRB34AA")).toBe("srb")
    expect(footnoteKind("srb6")).toBe("srb")
  })
})
