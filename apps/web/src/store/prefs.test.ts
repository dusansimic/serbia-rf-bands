import { beforeEach, describe, expect, it } from "vitest"
import { dictionaries } from "@/i18n"
import { usePrefs } from "./prefs"

describe("prefs store", () => {
  beforeEach(() => {
    usePrefs.setState({ language: "en", hamOnly: false, scaleMode: "linear", theme: "dark" })
  })

  it("defaults to English", () => {
    expect(usePrefs.getState().language).toBe("en")
  })

  it("defaults to the dark theme and persists changes", () => {
    expect(usePrefs.getState().theme).toBe("dark")
    usePrefs.getState().setTheme("light")
    expect(usePrefs.getState().theme).toBe("light")
    expect(JSON.parse(localStorage.getItem("serbia-rf-bands:prefs") ?? "{}").state.theme).toBe(
      "light",
    )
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
