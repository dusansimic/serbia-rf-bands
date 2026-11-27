import { usePrefs, type Language } from "@/store/prefs"
import en, { type Dict } from "./en"
import srLatn from "./sr-Latn"

export type { Dict }

export const dictionaries: Record<Language, Dict> = {
  en,
  "sr-Latn": srLatn,
}

/** Returns the typed dictionary for the currently selected language. */
export function useT(): Dict {
  const language = usePrefs((s) => s.language)
  return dictionaries[language]
}
