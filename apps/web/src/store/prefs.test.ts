import { beforeEach, describe, expect, it } from "vitest"
import { dictionaries } from "@/i18n"
import { usePrefs } from "./prefs"

describe("prefs store", () => {
  beforeEach(() => {
    usePrefs.setState({ language: "en", hamOnly: false, scaleMode: "linear" })
  })

  it("defaults to English", () => {
    expect(usePrefs.getState().language).toBe("en")
  })

  it("updates the language", () => {
    usePrefs.getState().setLanguage("sr-Latn")
    expect(usePrefs.getState().language).toBe("sr-Latn")
  })
})

describe("i18n dictionaries", () => {
  it("has both languages with the same app name key", () => {
    expect(dictionaries.en.appName).toBeTruthy()
    expect(dictionaries["sr-Latn"].appName).toBeTruthy()
  })
})
