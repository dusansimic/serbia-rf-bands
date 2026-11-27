import { useMemo } from "react"
import type { DecadeInfo } from "@/data/types.gen"
import { groupColor, hamColor } from "@/features/shared/groups"
import { useRootData } from "@/features/shared/use-root-data"
import { buildHamTicks, buildRuns } from "./strip-math"

/** Tiny log-scale bar of one decade: group colours with amber ham ticks. Decorative. */
export function DecadeMiniBar({ decade, className }: { decade: DecadeInfo; className?: string }) {
  const { manifest, overview, hamBands } = useRootData()
  const { runs, ticks } = useMemo(
    () => ({
      runs: buildRuns(overview.ranges, decade.lowHz, decade.highHz, 100),
      ticks: buildHamTicks(hamBands.bands, decade.lowHz, decade.highHz, 100),
    }),
    [overview, hamBands, decade],
  )
  const ham = hamColor(manifest)
  return (
    <svg
      viewBox="0 0 100 14"
      preserveAspectRatio="none"
      className={className ?? "h-3.5 w-full"}
      aria-hidden
      focusable="false"
    >
      {runs.map((r, i) => (
        <rect
          key={i}
          x={r.x}
          y={3}
          width={Math.max(r.w, 0.3)}
          height={8}
          fill={groupColor(manifest, r.group)}
          shapeRendering="crispEdges"
        />
      ))}
      {ticks.map((t) => (
        <rect
          key={t.id}
          x={t.x0}
          y={0}
          width={Math.max(t.x1 - t.x0, 0.8)}
          height={14}
          fill={ham}
          shapeRendering="crispEdges"
        />
      ))}
    </svg>
  )
}
