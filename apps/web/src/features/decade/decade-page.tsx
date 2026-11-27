import { useEffect, useMemo } from "react"
import { Link, Outlet, useLoaderData, useParams } from "react-router"
import { formatRangeHz } from "@/data/freq"
import type { DecadeData } from "@/data/loaders"
import { findRange } from "@/data/selectors"
import { pickText } from "@/data/text"
import { matchesFilters } from "@/features/shared/groups"
import { useViewParams } from "@/features/shared/view-params"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"
import { AllocBar } from "./alloc-bar"
import { FiltersBar } from "./filters-bar"
import { RangesList } from "./ranges-list"

export function DecadePage() {
  const { decade, alloc, manifest } = useLoaderData() as DecadeData
  const params = useParams()
  const t = useT()
  const lang = usePrefs((s) => s.language)
  const { svc, primary, ham, scale, f, search } = useViewParams()

  const highlight = f === undefined ? undefined : findRange(alloc.ranges, f)
  const highlightId = highlight?.id

  const { visible, barDimmed, tableDimmed } = useMemo(() => {
    const visible = alloc.ranges.filter((r) => matchesFilters(manifest, r, { svc, primary }))
    const shown = new Set(visible.map((r) => r.id))
    const tableDimmed = new Set<string>()
    const barDimmed = new Set<string>()
    for (const r of alloc.ranges) {
      const hamDim = ham && !r.ham
      if (hamDim) {
        tableDimmed.add(r.id)
        barDimmed.add(r.id)
      }
      if (!shown.has(r.id)) barDimmed.add(r.id)
    }
    return { visible, barDimmed, tableDimmed }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alloc, manifest, search])

  useEffect(() => {
    if (!highlightId) return
    document
      .querySelector(`[data-range-id="${CSS.escape(highlightId)}"]`)
      ?.scrollIntoView({ block: "center" })
  }, [highlightId, decade.id])

  const currentRange = params.rangeId
    ? alloc.ranges.find((r) => r.id === params.rangeId)
    : undefined

  return (
    <div className="space-y-4">
      <nav aria-label={t.decade.breadcrumb} className="text-muted-foreground text-sm">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link to="/" className="hover:underline">
              {t.nav.spectrum}
            </Link>
          </li>
          <li aria-hidden>›</li>
          <li>
            {currentRange ? (
              <Link to={{ pathname: `/d/${decade.id}`, search }} className="hover:underline">
                {decade.id.toUpperCase()}
              </Link>
            ) : (
              <span aria-current="page" className="text-foreground">
                {decade.id.toUpperCase()}
              </span>
            )}
          </li>
          {currentRange && (
            <>
              <li aria-hidden>›</li>
              <li aria-current="page" className="text-foreground">
                {formatRangeHz(currentRange.lowHz, currentRange.highHz)}
              </li>
            </>
          )}
        </ol>
      </nav>

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">
          {t.decade.title} {decade.id.toUpperCase()}
        </h1>
        <p className="text-muted-foreground text-sm">
          {pickText(decade.name, lang)} · {formatRangeHz(Math.max(decade.lowHz, 0), decade.highHz)}{" "}
          · {t.common.rangesCount(decade.count)}
        </p>
      </header>

      <FiltersBar />

      <AllocBar
        decade={decade}
        ranges={alloc.ranges}
        scale={scale}
        highlightId={highlightId}
        dimmedIds={barDimmed}
        f={f}
        search={search}
      />
      <p className="text-muted-foreground text-xs">{t.decade.barHint}</p>

      <p className="text-muted-foreground text-xs" aria-live="polite">
        {t.decade.showing(visible.length, alloc.ranges.length)}
      </p>
      {visible.length === 0 ? (
        <p className="text-muted-foreground py-6 text-center text-sm">{t.decade.noMatches}</p>
      ) : (
        <RangesList
          decadeId={decade.id}
          ranges={visible}
          highlightId={highlightId}
          dimmedIds={tableDimmed}
          search={search}
        />
      )}
      <Outlet />
    </div>
  )
}
