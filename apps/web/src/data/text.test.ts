import { expect, it } from "vitest"
import { pickText } from "./text"

it("picks by language with fallback", () => {
  expect(pickText({ sr: "a", en: "b" }, "en")).toBe("b")
  expect(pickText({ sr: "a", en: "b" }, "sr-Latn")).toBe("a")
  expect(pickText({ sr: "a" }, "en")).toBe("a")
  expect(pickText({ en: "b" }, "sr-Latn")).toBe("b")
  expect(pickText(undefined, "en")).toBe("")
  expect(pickText({}, "en")).toBe("")
})
