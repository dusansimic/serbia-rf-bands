import { useMemo, type MouseEvent } from "react"
import { useNavigate, useParams } from "react-router"
import { cn } from "cn"
import { prefetch } from "@/data/cache"
import { formatRangeHz, hzToX } from "@/data/freq"
import { findDecade } from "@/data/selectors"
import { pickText } from "@/data/text"
import type { DecadeInfo } from "@/data/types.gen"
import { groupColor, hamColor } from "@/features/shared/groups"
import { useElementWidth } from "@/features/shared/use-element-width"
import { useIsNarrow } from "@/features/shared/use-media-query"
import { useRootData } from "@/features/shared/use-root-data"
import { useViewParams } from "@/features/shared/view-params"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"
import { DecadeMiniBar } from "./decade-mini-bar"
import { buildHamTicks, buildRuns, decadeSpan, hitHamTick } from "./strip-math"

const HEIGHT = 40
const FALLBACK_WIDTH = 900

function useStripTarget() {
  const { manifest, hamBands } = useRootData()
  const params = useParams()
  const band = params.bandId ? hamBands.bands.find((b) => b.id === params.bandId) : undefined
  const decadeId =
    params.decade ?? (band ? findDecade(manifest.decades, band.lowHz)?.id : undefined)
  return { decadeId, band }
}

export function OverviewStrip() {
  const narrow = useIsNarrow()
  const t = useT()
  return (
    <nav aria-label={t.strip.label} className="mx-auto w-full max-w-6xl px-4 pt-3">
      {narrow ? <DecadeTileRow /> : <StripSvg />}
    </nav>
  )
}

function decadeAria(decade: DecadeInfo, lang: "en" | "sr-Latn", t: ReturnType<typeof useT>) {
  return t.strip.decadeAria(
    pickText(decade.name, lang),
    formatRangeHz(Math.max(decade.lowHz, 0), decade.highHz),
    decade.count,
  )
}

function StripSvg() {
  const { manifest, overview, hamBands } = useRootData()
  const lang = usePrefs((s) => s.language)
  const t = useT()
  const navigate = useNavigate()
  const { decadeId, band } = useStripTarget()
  const { f } = useViewParams()
  const [ref, measured] = useElementWidth<HTMLDivElement>()
  const width = measured || FALLBACK_WIDTH

  const runs = useMemo(() => buildRuns(overview.ranges, 0, 3e12, width), [overview, width])
  const ticks = useMemo(() => buildHamTicks(hamBands.bands, 0, 3e12, width), [hamBands, width])
  const ham = hamColor(manifest)
  const current = manifest.decades.find((d) => d.id === decadeId)

  const onActivate = (e: MouseEvent<HTMLButtonElement>, decade: DecadeInfo) => {
    // Keyboard activation reports detail 0 and clientX 0: always go to the decade.
    if (e.detail > 0) {
      const rect = e.currentTarget.parentElement!.getBoundingClientRect()
      const bandId = hitHamTick(ticks, e.clientX - rect.left)
      if (bandId) {
        void navigate(`/band/${bandId}`)
        return
      }
    }
    void navigate(`/d/${decade.id}`)
  }

  return (
    <div ref={ref} className="relative w-full" style={{ height: HEIGHT }}>
      <svg
        width={width}
        height={HEIGHT}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        className="text-foreground absolute inset-0 block"
        aria-hidden
        focusable="false"
      >
        {runs.map((r, i) => (
          <rect
            key={i}
            x={r.x}
            y={16}
            width={Math.max(r.w, 0.5)}
            height={18}
            fill={groupColor(manifest, r.group)}
            shapeRendering="crispEdges"
          />
        ))}
        {manifest.decades.map((d) => {
          const [x0, x1] = decadeSpan(d, width)
          return (
            <g key={d.id}>
              {d.id !== "vlf" && (
                <line x1={x0} x2={x0} y1={12} y2={38} stroke="currentColor" strokeOpacity={0.55} />
              )}
              <text
                x={(x0 + x1) / 2}
                y={10}
                textAnchor="middle"
                fontSize={10}
                fill="currentColor"
                fillOpacity={d.id === decadeId ? 1 : 0.65}
                fontWeight={d.id === decadeId ? 700 : 400}
              >
                {d.id.toUpperCase()}
              </text>
            </g>
          )
        })}
        {ticks.map((tk) => (
          <rect
            key={tk.id}
            x={tk.x0}
            y={12}
            width={Math.max(tk.x1 - tk.x0, 2)}
            height={26}
            fill={ham}
            opacity={band && band.id === tk.id ? 1 : 0.9}
          />
        ))}
        {current && !band && (
          <Bracket x0={decadeSpan(current, width)[0]} x1={decadeSpan(current, width)[1]} />
        )}
        {band && (
          <Bracket
            x0={hzToX(band.lowHz, width) - 3}
            x1={Math.max(hzToX(band.highHz, width), hzToX(band.lowHz, width) + 2) + 3}
            inset={2}
          />
        )}
        {f !== undefined && (
          <g aria-label={t.strip.frequencyMarker}>
            <line
              x1={hzToX(f, width)}
              x2={hzToX(f, width)}
              y1={0}
              y2={HEIGHT}
              stroke="currentColor"
              strokeWidth={2}
            />
            <path
              d={`M${hzToX(f, width) - 4} 0 L${hzToX(f, width) + 4} 0 L${hzToX(f, width)} 6 Z`}
              fill="currentColor"
            />
          </g>
        )}
      </svg>
      {manifest.decades.map((d) => {
        const [x0, x1] = decadeSpan(d, width)
        return (
          <button
            key={d.id}
            type="button"
            aria-label={decadeAria(d, lang, t)}
            aria-current={d.id === decadeId ? "true" : undefined}
            className="absolute top-0 rounded-sm focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--focus-ring)"
            style={{ left: x0, width: Math.max(x1 - x0, 8), height: HEIGHT }}
            onClick={(e) => onActivate(e, d)}
            onPointerEnter={() => prefetch(d.file)}
            onFocus={() => prefetch(d.file)}
          />
        )
      })}
    </div>
  )
}

function Bracket({ x0, x1, inset = 0 }: { x0: number; x1: number; inset?: number }) {
  return (
    <rect
      x={x0 + 0.75}
      y={1 + inset}
      width={Math.max(x1 - x0 - 1.5, 2)}
      height={HEIGHT - 2 - inset * 2}
      rx={2}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
    />
  )
}

function DecadeTileRow() {
  const { manifest } = useRootData()
  const lang = usePrefs((s) => s.language)
  const t = useT()
  const navigate = useNavigate()
  const { decadeId } = useStripTarget()
  return (
    <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
      {manifest.decades.map((d) => (
        <button
          key={d.id}
          type="button"
          aria-label={decadeAria(d, lang, t)}
          aria-current={d.id === decadeId ? "true" : undefined}
          onClick={() => void navigate(`/d/${d.id}`)}
          onFocus={() => prefetch(d.file)}
          onPointerEnter={() => prefetch(d.file)}
          className={cn(
            "bg-card flex min-h-10 w-20 shrink-0 flex-col gap-1 rounded-md border px-2 py-1.5 text-left",
            d.id === decadeId && "border-foreground",
          )}
        >
          <span className="text-xs font-semibold">{d.id.toUpperCase()}</span>
          <DecadeMiniBar decade={d} />
        </button>
      ))}
    </div>
  )
}
