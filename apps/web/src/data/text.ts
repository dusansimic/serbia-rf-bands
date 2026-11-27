import type { Language } from "@/store/prefs"
import type { TextOpt } from "./types.gen"

type Lang = Language | "sr" | "en"

/**
 * Picks the text for `lang`, falling back to the other language.
 * Descriptive text may be sr-only (application/condition) or en-only (ham usage, spot labels).
 */
export function pickText(text: TextOpt | undefined | null, lang: Lang): string {
  if (!text) return ""
  const preferSr = lang === "sr" || lang === "sr-Latn"
  const [first, second] = preferSr ? [text.sr, text.en] : [text.en, text.sr]
  return first || second || ""
}
