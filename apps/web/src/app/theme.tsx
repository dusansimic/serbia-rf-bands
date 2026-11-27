import { useEffect } from "react"
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useT } from "@/i18n"
import { THEMES, usePrefs, type Theme } from "@/store/prefs"

const DARK_QUERY = "(prefers-color-scheme: dark)"

/** Whether the `dark` class should be set for a theme preference. Pure. */
export function resolveDark(theme: Theme, systemDark: boolean): boolean {
  return theme === "system" ? systemDark : theme === "dark"
}

/** Keeps `<html class="dark">` in sync with the theme pref (and the OS setting for "system"). */
export function useApplyTheme(): void {
  const theme = usePrefs((s) => s.theme)
  useEffect(() => {
    const m = window.matchMedia(DARK_QUERY)
    const apply = () => {
      const dark = resolveDark(theme, m.matches)
      document.documentElement.classList.toggle("dark", dark)
      document.documentElement.style.colorScheme = dark ? "dark" : "light"
    }
    apply()
    if (theme !== "system") return
    m.addEventListener("change", apply)
    return () => m.removeEventListener("change", apply)
  }, [theme])
}

const ICONS = { system: MonitorIcon, dark: MoonIcon, light: SunIcon } as const

/** Cycles system -> dark -> light. */
export function ThemeToggle() {
  const t = useT()
  const theme = usePrefs((s) => s.theme)
  const setTheme = usePrefs((s) => s.setTheme)
  const labels: Record<Theme, string> = {
    system: t.header.themeSystem,
    dark: t.header.themeDark,
    light: t.header.themeLight,
  }
  const Icon = ICONS[theme]
  const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]!
  return (
    <Button
      variant="outline"
      size="icon-sm"
      aria-label={t.header.theme(labels[theme])}
      title={t.header.theme(labels[theme])}
      onClick={() => setTheme(next)}
    >
      <Icon aria-hidden="true" />
    </Button>
  )
}
