import { useLoaderData, useNavigate } from "react-router"
import { formatRangeHz } from "@/data/freq"
import type { RangeData } from "@/data/loaders"
import { pickText } from "@/data/text"
import { FootnoteContent } from "@/features/footnotes/footnote-content"
import { rangeFootnoteIds } from "@/features/shared/groups"
import { ResponsiveSheet } from "@/features/shared/responsive-sheet"
import { ServiceChip } from "@/features/shared/service-chip"
import { useViewParams } from "@/features/shared/view-params"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"
import { ApplicationsList } from "./applications-list"
import { BandPlanLink } from "./range-parts"

/** `/d/:decade/r/:rangeId`: the full range as a side sheet / bottom drawer over the decade view. */
export function RangeSheet() {
  const { decade, range, manifest } = useLoaderData() as RangeData
  const navigate = useNavigate()
  const { search } = useViewParams()
  const t = useT()
  const lang = usePrefs((s) => s.language)
  const footnotes = rangeFootnoteIds(range)

  return (
    <ResponsiveSheet
      open
      onOpenChange={(open) => {
        if (!open)
          void navigate({ pathname: `/d/${decade.id}`, search }, { preventScrollReset: true })
      }}
      title={formatRangeHz(range.lowHz, range.highHz)}
      description={t.range.description(decade.id.toUpperCase())}
    >
      <div className="space-y-5">
        <p className="text-muted-foreground text-xs">{range.label}</p>

        <section aria-labelledby="rs-alloc" className="space-y-2">
          <h3 id="rs-alloc" className="text-sm font-semibold">
            {t.range.allocations}
          </h3>
          <ul className="space-y-1.5">
            {range.allocations.map((a, i) => (
              <li key={`${a.service}-${i}`} className="flex flex-wrap items-center gap-1.5">
                <ServiceChip service={a.service} primary={a.primary} />
                {a.qualifier && (
                  <span className="text-muted-foreground text-xs">
                    {pickText(a.qualifier, lang)}
                  </span>
                )}
                {(a.footnotes ?? []).length > 0 && (
                  <span className="text-muted-foreground text-xs">[{a.footnotes!.join(", ")}]</span>
                )}
              </li>
            ))}
          </ul>
          <BandPlanLink range={range} />
        </section>

        <section aria-labelledby="rs-apps" className="space-y-2">
          <h3 id="rs-apps" className="text-sm font-semibold">
            {t.range.applications}
          </h3>
          <ApplicationsList applications={range.applications ?? []} />
        </section>

        <section aria-labelledby="rs-fn" className="space-y-2">
          <h3 id="rs-fn" className="text-sm font-semibold">
            {t.range.footnotes}
          </h3>
          {footnotes.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t.range.noFootnotes}</p>
          ) : (
            <ul className="space-y-3">
              {footnotes.map((id) => (
                <li key={id} className="border-l-2 pl-3">
                  <FootnoteContent id={id} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="rs-src" className="space-y-1">
          <h3 id="rs-src" className="text-sm font-semibold">
            {t.range.provenance}
          </h3>
          <ul className="text-muted-foreground space-y-0.5 text-xs">
            {range.prov.map((p, i) => (
              <li key={i}>
                {pickText(manifest.sources[p.source]?.title, lang) || p.source}
                {p.page !== undefined && ` · ${t.range.page} ${p.page}`}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </ResponsiveSheet>
  )
}
