import type { CSSProperties } from "react"
import type { Allocation } from "@/data/types.gen"
import type { Manifest } from "@/data/types.gen"
import { groupColor, groupOf } from "./groups"

/** Primary: solid. Secondary: 40% fill plus a hatch of the full colour. */
export function stripeStyle(color: string, primary: boolean): CSSProperties {
  if (primary) return { backgroundColor: color }
  return {
    backgroundColor: `color-mix(in srgb, ${color} 40%, transparent)`,
    backgroundImage: `repeating-linear-gradient(135deg, ${color} 0 1.5px, transparent 1.5px 5px)`,
  }
}

/** Per-service stripes stacked vertically inside a block (the block must have a height). */
export function AllocationStripes({
  manifest,
  allocations,
}: {
  manifest: Manifest
  allocations: Allocation[]
}) {
  return (
    <span className="pointer-events-none absolute inset-0 flex flex-col" aria-hidden>
      {allocations.map((a, i) => (
        <span
          key={`${a.service}-${i}`}
          className="min-h-0 flex-1"
          style={stripeStyle(groupColor(manifest, groupOf(manifest, a.service)), a.primary)}
        />
      ))}
    </span>
  )
}
