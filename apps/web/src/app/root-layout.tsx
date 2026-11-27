import { useEffect } from "react"
import { Link, NavLink, Outlet, useNavigation, useParams } from "react-router"
import { cn } from "cn"
import { Skeleton } from "@/components/ui/skeleton"
import { FootnoteParamSheet } from "@/features/footnotes/footnote-param-sheet"
import { OverviewStrip } from "@/features/overview-strip/overview-strip"
import { useViewParams } from "@/features/shared/view-params"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useT } from "@/i18n"
import { LANGUAGES, usePrefs, type Language } from "@/store/prefs"

const LANGUAGE_LABELS: Record<Language, string> = { en: "EN", "sr-Latn": "SR" }

export function RootLayout() {
  const t = useT()
  const language = usePrefs((s) => s.language)
  const setLanguage = usePrefs((s) => s.setLanguage)
  const hamOnly = usePrefs((s) => s.hamOnly)
  const setHamOnly = usePrefs((s) => s.setHamOnly)
  const onDecade = useParams().decade !== undefined
  const view = useViewParams()
  const navigation = useNavigation()

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  return (
    <TooltipProvider>
      <div className="flex min-h-svh flex-col">
        <a
          href="#main"
          className="bg-background sr-only z-50 rounded-md border px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
        >
          {t.common.skipToContent}
        </a>
        <header role="banner" className="bg-background/90 sticky top-0 z-40 border-b backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-2">
            <Link to="/" className="font-semibold tracking-tight">
              {t.appName}
            </Link>
            <input
              type="search"
              disabled
              aria-label={t.header.searchLabel}
              placeholder={t.header.searchPlaceholder}
              className="border-input bg-background placeholder:text-muted-foreground order-last h-9 min-w-0 flex-1 basis-full rounded-md border px-3 text-sm sm:order-none sm:basis-0"
            />
            <Toggle
              variant="outline"
              size="sm"
              pressed={onDecade ? view.ham : hamOnly}
              onPressedChange={(v) =>
                onDecade ? view.update({ ham: v ? "1" : null }) : setHamOnly(v)
              }
              className="ml-auto sm:ml-0"
            >
              {t.header.hamOnly}
            </Toggle>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={language}
              aria-label={t.header.language}
              onValueChange={(v) => {
                if (v) setLanguage(v as Language)
              }}
            >
              {LANGUAGES.map((l) => (
                <ToggleGroupItem key={l} value={l} aria-label={l}>
                  {LANGUAGE_LABELS[l]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <nav className="mx-auto flex max-w-6xl gap-4 px-4 pb-2 text-sm">
            <NavLink to="/" end className="aria-[current=page]:font-semibold">
              {t.nav.spectrum}
            </NavLink>
            <NavLink to="/about" className="aria-[current=page]:font-semibold">
              {t.nav.about}
            </NavLink>
          </nav>
        </header>
        <OverviewStrip />
        <main
          id="main"
          tabIndex={-1}
          aria-busy={navigation.state === "loading"}
          className={cn(
            "mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none transition-opacity",
            navigation.state === "loading" && "opacity-60",
          )}
        >
          <Outlet />
        </main>
        <FootnoteParamSheet />
        <footer className="text-muted-foreground flex flex-col items-center gap-1 border-t px-4 py-4 text-center text-xs">
          <p>{t.footer.disclaimer}</p>
          <Link
            to="/about"
            className="inline-flex min-h-8 items-center underline underline-offset-4"
          >
            {t.footer.about}
          </Link>
        </footer>
      </div>
    </TooltipProvider>
  )
}

/** Shown while the root loader (manifest, overview, ham bands) loads on first visit. */
export function RootFallback() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6" role="status" aria-busy="true">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}
