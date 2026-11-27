import { useCallback, useMemo, useState } from "react"
import { useLoaderData, useSearchParams } from "react-router"
import { formatHz, formatRangeHz } from "@/data/freq"
import type { BandData } from "@/data/loaders"
import { parseFParam } from "@/data/selectors"
import { pickText } from "@/data/text"
import type { Segment } from "@/data/types.gen"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"
import { BandHeader, Breadcrumb } from "./band-header"
import { parseKind, type KindFilter } from "./channels"
import { ChannelsSection } from "./channels-section"
import { FAMILIES, FAMILY_COLOR, modeFamily } from "./modes"
import { RatelRows } from "./ratel-rows"
import { SegmentBar, type BarLink } from "./segment-bar"
import { SegmentPanel } from "./segment-panel"

export function BandPage() {
  const t = useT()
  const lang = usePrefs((s) => s.language)
  const { band, channels, manifest } = useLoaderData() as BandData
  const [sp, setSp] = useSearchParams()

  const kind = parseKind(sp.get("kind"))
  const segParam = sp.get("seg")
  const segmentId = band.segments.some((s) => s.id === segParam)
    ? (segParam ?? undefined)
    : undefined
  const f = parseFParam(sp.get("f"))

  const [panelSegId, setPanelSegId] = useState<string | undefined>()
  const [link, setLink] = useState<BarLink | undefined>()

  const patch = useCallback(
    (p: Record<string, string | null>) =>
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(p)) {
            if (v === null || v === "") next.delete(k)
            else next.set(k, v)
          }
          return next
        },
        { preventScrollReset: true },
      ),
    [setSp],
  )

  const selectSegment = (seg: Segment) => {
    patch({ seg: seg.id })
    setPanelSegId(seg.id)
  }
  const families = useMemo(() => {
    const used = new Set(band.segments.map((s) => modeFamily(s.modes)))
    return FAMILIES.filter((fam) => used.has(fam))
  }, [band])
  const panelSegment = band.segments.find((s) => s.id === panelSegId)
  const segChannelCount = useMemo(
    () =>
      channels ? channels.channels.filter((c) => c.segmentId === panelSegId).length : undefined,
    [channels, panelSegId],
  )

  return (
    <div className="space-y-8">
      <Breadcrumb band={band} manifest={manifest} />
      <BandHeader band={band} />

      <section aria-labelledby="plan-title" className="space-y-3">
        <h2 id="plan-title" className="text-lg font-semibold">
          {t.bandView.planTitle}
        </h2>
        <SegmentBar
          band={band}
          activeSegmentId={segmentId}
          onSelect={selectSegment}
          markerHz={f}
          link={link}
        />
        <ul aria-label={t.bandView.legend} className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {families.map((fam) => (
            <li key={fam} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block size-3 rounded-sm"
                style={{ backgroundColor: FAMILY_COLOR[fam] }}
              />
              {t.bandView.families[fam]}
            </li>
          ))}
          {band.spots.length > 0 && (
            <li className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block size-2 rotate-45 border border-white bg-black"
              />
              {t.bandView.spotMarker}
            </li>
          )}
          {f !== undefined && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block h-3 w-0.5 bg-yellow-300" />
              {t.bandView.selectedFreq}
            </li>
          )}
        </ul>

        {band.spots.length > 0 && (
          <div className="space-y-1.5">
            <h3 className="text-muted-foreground text-xs font-medium">{t.bandView.spotsTitle}</h3>
            <ul className="flex flex-wrap gap-2" data-testid="spots">
              {band.spots.map((s) => (
                <li key={`${s.freqHz}-${s.kind}`}>
                  <button
                    type="button"
                    aria-pressed={f === s.freqHz}
                    onClick={() => patch({ f: f === s.freqHz ? null : String(s.freqHz) })}
                    className="hover:bg-muted/40 aria-pressed:border-yellow-600 dark:aria-pressed:border-yellow-300 inline-flex min-h-8 items-center gap-2 rounded-md border px-2.5 text-xs"
                  >
                    <span className="tabular-nums">{formatHz(s.freqHz)}</span>
                    <span className="text-muted-foreground">{pickText(s.label, lang)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <details className="text-sm">
          <summary className="hover:bg-muted/40 inline-flex min-h-8 cursor-pointer items-center rounded-md px-2 text-xs font-medium">
            {t.bandView.segmentsList} ({band.segments.length})
          </summary>
          <ul className="mt-1 divide-y rounded-md border">
            {band.segments.map((seg) => (
              <li key={seg.id}>
                <button
                  type="button"
                  aria-pressed={seg.id === segmentId}
                  onClick={() => selectSegment(seg)}
                  className="hover:bg-muted/40 aria-pressed:bg-muted/60 flex min-h-9 w-full items-center gap-3 px-3 py-1.5 text-left"
                >
                  <span
                    aria-hidden="true"
                    className="inline-block size-3 shrink-0 rounded-sm"
                    style={{ backgroundColor: FAMILY_COLOR[modeFamily(seg.modes)] }}
                  />
                  <span className="shrink-0 tabular-nums">
                    {formatRangeHz(seg.lowHz, seg.highHz)}
                  </span>
                  <span className="text-muted-foreground min-w-0 text-xs">
                    {pickText(seg.usage, lang)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      </section>

      {channels ? (
        <ChannelsSection
          key={band.id}
          band={band}
          file={channels}
          kind={kind}
          segmentId={segmentId}
          highlightHz={f}
          onKind={(k: KindFilter) => patch({ kind: k === "all" ? null : k })}
          onClearSegment={() => patch({ seg: null })}
          onLink={setLink}
        />
      ) : (
        <p className="text-muted-foreground rounded-md border p-4 text-sm">
          {t.bandView.noChannelPlan}
        </p>
      )}

      <RatelRows band={band} manifest={manifest} />

      <SegmentPanel
        segment={panelSegment}
        manifest={manifest}
        channelCount={segChannelCount}
        onOpenChange={(open) => {
          if (!open) setPanelSegId(undefined)
        }}
        onShowChannels={() => {
          setPanelSegId(undefined)
          setTimeout(
            () => document.getElementById("channels")?.scrollIntoView({ behavior: "smooth" }),
            200,
          )
        }}
      />
    </div>
  )
}
