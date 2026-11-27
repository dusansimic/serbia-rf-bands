import { useEffect, useState } from "react"
import { Link } from "react-router"
import { Badge } from "@/components/ui/badge"
import { formatRangeHz } from "@/data/freq"
import { getAlloc } from "@/data/loaders"
import { pickText } from "@/data/text"
import type { AllocationRange, HamBand, Manifest } from "@/data/types.gen"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"

interface Row {
  decade: string
  range: AllocationRange
}

/** Lists the RATEL allocation rows overlapping the band; decade chunks load on demand. */
export function RatelRows({ band, manifest }: { band: HamBand; manifest: Manifest }) {
  const t = useT()
  const lang = usePrefs((s) => s.language)
  const [state, setState] = useState<{ bandId: string; rows: Row[] } | undefined>()

  useEffect(() => {
    let cancelled = false
    const decades = manifest.decades.filter((d) => d.lowHz < band.highHz && d.highHz > band.lowHz)
    void Promise.all(decades.map((d) => getAlloc(d))).then((files) => {
      if (cancelled) return
      const rows = files.flatMap((f) =>
        f.ranges
          .filter((r) => r.lowHz < band.highHz && r.highHz > band.lowHz)
          .map((range) => ({ decade: f.decade, range })),
      )
      setState({ bandId: band.id, rows })
    })
    return () => {
      cancelled = true
    }
  }, [band, manifest])

  const rows = state?.bandId === band.id ? state.rows : undefined
  return (
    <section aria-labelledby="ratel-title" className="space-y-3">
      <h2 id="ratel-title" className="text-lg font-semibold">
        {t.bandView.ratelTitle}
      </h2>
      {rows === undefined ? null : rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t.bandView.ratelEmpty}</p>
      ) : (
        <ul className="divide-y rounded-md border" data-testid="ratel-rows">
          {rows.map(({ decade, range }) => (
            <li key={`${decade}-${range.id}`}>
              <Link
                to={`/d/${decade}/r/${range.id}`}
                className="hover:bg-muted/40 flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm"
              >
                <span className="tabular-nums">{formatRangeHz(range.lowHz, range.highHz)}</span>
                <span className="text-muted-foreground min-w-0 flex-1">
                  {range.allocations
                    .map((a) => pickText(manifest.services[a.service]?.name, lang) || a.service)
                    .join(" · ")}
                </span>
                {range.ham && <Badge variant="outline">{t.bandView.ratelHam}</Badge>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
