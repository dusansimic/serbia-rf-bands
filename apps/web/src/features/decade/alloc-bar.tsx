import { useMemo } from "react"
import { useNavigate } from "react-router"
import { cn } from "cn"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { formatHz, formatRangeHz } from "@/data/freq"
import type { AllocationRange, DecadeInfo } from "@/data/types.gen"
import { hamColor, rangeAriaLabel } from "@/features/shared/groups"
import { ServiceChip } from "@/features/shared/service-chip"
import { AllocationStripes } from "@/features/shared/stripes"
import { useElementWidth } from "@/features/shared/use-element-width"
import { useRootData } from "@/features/shared/use-root-data"
import { useT } from "@/i18n"
import { usePrefs, type ScaleMode } from "@/store/prefs"
import { frequencyX, layoutBlocks } from "./alloc-bar-layout"

const BAR_HEIGHT = 84

export function AllocBar({
  decade,
  ranges,
  scale,
  highlightId,
  dimmedIds,
  f,
  search,
}: {
  decade: DecadeInfo
  ranges: AllocationRange[]
  scale: ScaleMode
  highlightId?: string
  dimmedIds: ReadonlySet<string>
  f?: number
  search: string
}) {
  const { manifest } = useRootData()
  const lang = usePrefs((s) => s.language)
  const t = useT()
  const navigate = useNavigate()
  const [ref, measured] = useElementWidth<HTMLDivElement>()
  const width = measured || 320
  const blocks = useMemo(
    () => layoutBlocks(ranges, decade, width, scale),
    [ranges, decade, width, scale],
  )
  const fx = f === undefined ? undefined : frequencyX(ranges, blocks, f, decade, width, scale)
  const ham = hamColor(manifest)
  const decadeName = decade.id.toUpperCase()

  return (
    <div className="space-y-1">
      <div
        ref={ref}
        role="group"
        aria-label={t.decade.barLabel(decadeName)}
        className="relative w-full overflow-hidden rounded-md border"
        style={{ height: BAR_HEIGHT }}
      >
        {ranges.map((r, i) => {
          const b = blocks[i]!
          const label = rangeAriaLabel(manifest, r, lang, t)
          return (
            <Tooltip key={r.id}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={label}
                  data-bar-range={r.id}
                  data-highlight={r.id === highlightId ? "true" : undefined}
                  onClick={() => void navigate({ pathname: `/d/${decade.id}/r/${r.id}`, search })}
                  className={cn(
                    "absolute top-0 bottom-0 overflow-hidden shadow-[inset_-1px_0_0_#000] focus-visible:z-20 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--focus-ring)",
                    dimmedIds.has(r.id) && "opacity-25",
                    r.id === highlightId &&
                      "z-10 outline-2 -outline-offset-2 outline-(--focus-ring)",
                  )}
                  style={{ left: b.left, width: b.width }}
                >
                  <AllocationStripes manifest={manifest} allocations={r.allocations} />
                  {r.ham && (
                    <span
                      aria-hidden
                      className="absolute inset-x-0 bottom-0 h-1"
                      style={{ backgroundColor: ham }}
                    />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                <div className="space-y-1">
                  <div className="font-medium">{formatRangeHz(r.lowHz, r.highHz)}</div>
                  <div className="flex flex-wrap gap-1">
                    {r.allocations.map((a, k) => (
                      <ServiceChip key={k} service={a.service} primary={a.primary} />
                    ))}
                  </div>
                </div>
              </TooltipContent>
            </Tooltip>
          )
        })}
        {fx !== undefined && (
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 bottom-0 z-30 w-0.5 bg-white"
            style={{ left: Math.min(Math.max(fx, 0), width - 2) }}
          />
        )}
      </div>
      <div className="text-muted-foreground flex justify-between text-[11px]" aria-hidden>
        {scale === "linear" ? (
          <>
            <span>{formatHz(decade.lowHz)}</span>
            <span>{formatHz(decade.highHz)}</span>
          </>
        ) : (
          <span>{t.decade.filters.equal}</span>
        )}
      </div>
    </div>
  )
}
