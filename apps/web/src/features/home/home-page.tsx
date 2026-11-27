import { Link } from "react-router"
import { Badge } from "@/components/ui/badge"
import { prefetch } from "@/data/cache"
import { formatRangeHz } from "@/data/freq"
import { pickText } from "@/data/text"
import { DecadeMiniBar } from "@/features/overview-strip/decade-mini-bar"
import { hamColor } from "@/features/shared/groups"
import { useRootData } from "@/features/shared/use-root-data"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"

export function HomePage() {
  const { manifest, hamBands } = useRootData()
  const t = useT()
  const lang = usePrefs((s) => s.language)
  const ham = hamColor(manifest)

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{t.home.title}</h1>
        <p className="text-muted-foreground">{t.home.intro}</p>
      </header>

      <section aria-labelledby="home-decades" className="space-y-3">
        <h2 id="home-decades" className="text-lg font-semibold">
          {t.home.decadesHeading}
        </h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {manifest.decades.map((d) => {
            const hamCount = hamBands.bands.filter(
              (b) => b.highHz > Math.max(d.lowHz, 1) && b.lowHz < d.highHz,
            ).length
            return (
              <li key={d.id}>
                <Link
                  to={`/d/${d.id}`}
                  data-decade-tile={d.id}
                  onPointerEnter={() => prefetch(d.file)}
                  onFocus={() => prefetch(d.file)}
                  className="bg-card hover:bg-accent flex h-full min-h-20 flex-col gap-1.5 rounded-md border p-3 focus-visible:outline-2 focus-visible:outline-(--focus-ring)"
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">{d.id.toUpperCase()}</span>
                    <span className="text-muted-foreground text-xs">
                      {formatRangeHz(Math.max(d.lowHz, 0), d.highHz)}
                    </span>
                  </span>
                  <DecadeMiniBar decade={d} />
                  <span className="text-muted-foreground text-xs">{pickText(d.name, lang)}</span>
                  <span className="text-muted-foreground mt-auto text-xs">
                    {t.common.rangesCount(d.count)}
                    {hamCount > 0 && (
                      <>
                        {" · "}
                        <span className="text-amber-700 dark:text-amber-400">
                          {t.home.hamBandsInDecade(hamCount)}
                        </span>
                      </>
                    )}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="home-ham" className="space-y-3">
        <div className="space-y-1">
          <h2 id="home-ham" className="text-lg font-semibold">
            {t.home.hamHeading}
          </h2>
          <p className="text-muted-foreground text-sm">{t.home.hamIntro}</p>
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" data-testid="ham-grid">
          {hamBands.bands.map((b) => (
            <li key={b.id}>
              <Link
                to={`/band/${b.id}`}
                data-ham-card={b.id}
                onPointerEnter={() => b.channelsRef && prefetch(b.channelsRef)}
                onFocus={() => b.channelsRef && prefetch(b.channelsRef)}
                className="bg-card hover:bg-accent flex h-full min-h-20 flex-col gap-1 rounded-md border border-l-4 p-3 focus-visible:outline-2 focus-visible:outline-(--focus-ring)"
                style={{ borderLeftColor: ham }}
              >
                <span className="font-semibold">{pickText(b.name, lang)}</span>
                <span className="text-muted-foreground text-xs">
                  {formatRangeHz(b.lowHz, b.highHz)}
                </span>
                <span className="mt-auto flex items-center gap-1 pt-1">
                  <span className="text-muted-foreground sr-only">{t.home.classLabel}</span>
                  {b.classes.map((c) => (
                    <Badge key={c} variant="outline" aria-label={`${t.home.classLabel} ${c}`}>
                      {c}
                    </Badge>
                  ))}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
