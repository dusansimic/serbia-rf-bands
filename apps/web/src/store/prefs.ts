import { create } from "zustand"
import { persist } from "zustand/middleware"

export type Language = "en" | "sr-Latn"
export type ScaleMode = "linear" | "equal"
export type Theme = "system" | "dark" | "light"

export const LANGUAGES: readonly Language[] = ["en", "sr-Latn"]
export const THEMES: readonly Theme[] = ["system", "dark", "light"]

export interface PrefsState {
  language: Language
  hamOnly: boolean
  scaleMode: ScaleMode
  theme: Theme
  setLanguage: (language: Language) => void
  setHamOnly: (hamOnly: boolean) => void
  setScaleMode: (scaleMode: ScaleMode) => void
  setTheme: (theme: Theme) => void
}

/** Persisted UI preferences only. View state lives in the URL. */
export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      language: "en",
      hamOnly: false,
      scaleMode: "linear",
      theme: "dark",
      setLanguage: (language) => set({ language }),
      setHamOnly: (hamOnly) => set({ hamOnly }),
      setScaleMode: (scaleMode) => set({ scaleMode }),
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: "serbia-rf-bands:prefs",
      partialize: (s) => ({
        language: s.language,
        hamOnly: s.hamOnly,
        scaleMode: s.scaleMode,
        theme: s.theme,
      }),
    },
  ),
)
