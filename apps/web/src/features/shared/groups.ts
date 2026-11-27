import { formatRangeHz } from "@/data/freq"
import { pickText } from "@/data/text"
import type { AllocationRange, Manifest, ServiceInfo } from "@/data/types.gen"
import type { Dict } from "@/i18n"
import type { Language } from "@/store/prefs"

export type GroupId = ServiceInfo["group"]

export const GROUP_IDS: readonly GroupId[] = [
  "fixed",
  "mobile",
  "broadcasting",
  "amateur",
  "radiodetermination",
  "space",
  "science",
  "unallocated",
]

export const FALLBACK_COLOR = "#8a93a0"
export const HAM_COLOR_FALLBACK = "#ffb020"

export function isGroupId(value: string): value is GroupId {
  return (GROUP_IDS as readonly string[]).includes(value)
}

export function groupOf(manifest: Manifest, serviceId: string): GroupId {
  return manifest.services[serviceId]?.group ?? "unallocated"
}

export function groupColor(manifest: Manifest, group: GroupId): string {
  return manifest.groups[group]?.color ?? FALLBACK_COLOR
}

export function hamColor(manifest: Manifest): string {
  return groupColor(manifest, "amateur") || HAM_COLOR_FALLBACK
}

export function serviceColor(manifest: Manifest, serviceId: string): string {
  return groupColor(manifest, groupOf(manifest, serviceId))
}

export function serviceName(manifest: Manifest, serviceId: string, lang: Language): string {
  const info = manifest.services[serviceId]
  return info ? pickText(info.name, lang) : serviceId
}

/** "144–146 MHz: Amateur primary, Amateur-satellite primary". */
export function rangeAriaLabel(
  manifest: Manifest,
  range: AllocationRange,
  lang: Language,
  t: Dict,
): string {
  const parts = range.allocations.map((a) => {
    const name = serviceName(manifest, a.service, lang)
    if (a.service === "not-allocated") return name
    return `${name} ${a.primary ? t.common.primary : t.common.secondary}`
  })
  return `${formatRangeHz(range.lowHz, range.highHz)}: ${parts.join(", ")}`
}

export interface RangeFilters {
  svc: ReadonlySet<GroupId>
  primary: boolean
}

/** Group + primary filters. Empty `svc` matches every group. */
export function matchesFilters(
  manifest: Manifest,
  range: AllocationRange,
  filters: RangeFilters,
): boolean {
  if (filters.svc.size === 0 && !filters.primary) return true
  return range.allocations.some((a) => {
    if (filters.primary && !a.primary) return false
    return filters.svc.size === 0 || filters.svc.has(groupOf(manifest, a.service))
  })
}

/** Unique footnote ids of a range: whole-band first, then per-service ones, in order. */
export function rangeFootnoteIds(range: AllocationRange): string[] {
  const out = new Set<string>(range.footnotes ?? [])
  for (const a of range.allocations) for (const f of a.footnotes ?? []) out.add(f)
  return [...out]
}

/** Unique licensing codes over all applications of a range. */
export function rangeLicensing(range: AllocationRange): string[] {
  const out = new Set<string>()
  for (const app of range.applications ?? []) for (const l of app.licensing ?? []) out.add(l)
  return [...out]
}
