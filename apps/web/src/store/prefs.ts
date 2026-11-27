import { create } from "zustand"
import { persist } from "zustand/middleware"

export type Language = "en" | "sr-Latn"
export type ScaleMode = "linear" | "equal"

export const LANGUAGES: readonly Language[] = ["en", "sr-Latn"]

export interface PrefsState {
  language: Language
  hamOnly: boolean
  scaleMode: ScaleMode
  setLanguage: (language: Language) => void
  setHamOnly: (hamOnly: boolean) => void
  setScaleMode: (scaleMode: ScaleMode) => void
}

/** Persisted UI preferences only. View state lives in the URL. */
export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      language: "en",
      hamOnly: false,
      scaleMode: "linear",
      setLanguage: (language) => set({ language }),
      setHamOnly: (hamOnly) => set({ hamOnly }),
      setScaleMode: (scaleMode) => set({ scaleMode }),
    }),
    {
      name: "serbia-rf-bands:prefs",
      partialize: (s) => ({ language: s.language, hamOnly: s.hamOnly, scaleMode: s.scaleMode }),
    },
  ),
)
