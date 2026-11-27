import { Link } from "react-router"
import { formatRangeHz } from "@/data/freq"
import type { AllocationRange } from "@/data/types.gen"
import { FootnoteBadges } from "@/features/footnotes/footnote-badge"
import { rangeFootnoteIds, rangeLicensing } from "@/features/shared/groups"
import { ServiceChip } from "@/features/shared/service-chip"
import { useT } from "@/i18n"
import { LicensingBadge } from "./applications-list"

export function RangeLink({
  decadeId,
  range,
  search,
}: {
  decadeId: string
  range: AllocationRange
  search: string
}) {
  const t = useT()
  return (
    <Link
      to={{ pathname: `/d/${decadeId}/r/${range.id}`, search }}
      title={t.decade.openRange}
      className="inline-flex min-h-8 items-center font-medium whitespace-nowrap underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-(--focus-ring)"
    >
      {formatRangeHz(range.lowHz, range.highHz)}
    </Link>
  )
}

export function ServiceChips({ range }: { range: AllocationRange }) {
  return (
    <span className="flex flex-wrap gap-1">
      {range.allocations.map((a, i) => (
        <ServiceChip key={`${a.service}-${i}`} service={a.service} primary={a.primary} />
      ))}
    </span>
  )
}

export function RangeFootnotes({ range }: { range: AllocationRange }) {
  return <FootnoteBadges ids={rangeFootnoteIds(range)} />
}

export function LicensingCodes({ range }: { range: AllocationRange }) {
  const codes = rangeLicensing(range)
  return (
    <span className="flex flex-wrap gap-1">
      {codes.map((c) => (
        <LicensingBadge key={c} code={c} />
      ))}
    </span>
  )
}

export function BandPlanLink({ range }: { range: AllocationRange }) {
  const t = useT()
  if (!range.hamBandId) return null
  return (
    <Link
      to={`/band/${range.hamBandId}`}
      className="inline-flex min-h-8 items-center text-sm font-medium text-amber-700 dark:text-amber-400 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-(--focus-ring)"
    >
      {t.decade.openBandPlan}
    </Link>
  )
}
