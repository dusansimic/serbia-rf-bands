import type { Channel, ChannelFile, Prov, TextOpt } from "@/data/types.gen"

export type KindFilter = "all" | "simplex" | "repeater" | "digital" | "spot"
export const KIND_TABS: readonly KindFilter[] = ["all", "simplex", "repeater", "digital", "spot"]

export function parseKind(value: string | null): KindFilter {
  return KIND_TABS.includes(value as KindFilter) ? (value as KindFilter) : "all"
}

export type ChannelStatus = "active" | "reserved" | "unavailable"

/** Flattened row model: repeater input cells are resolved against their output channel. */
export interface ChannelView {
  id: string
  channel: Channel
  designator: string
  legacy: string[]
  kind: Channel["kind"]
  outputHz: number | undefined
  inputHz: number | undefined
  /** input - output, in Hz (negative = input below output). */
  shiftHz: number | undefined
  ctcssHz: number | undefined
  modes: Channel["modes"]
  usage: TextOpt | undefined
  segmentId: string | undefined
  /** True for a bare 70 cm repeater input cell (`inputOf` set). */
  isInputCell: boolean
  inputOf: string | undefined
  status: ChannelStatus
  outsideRatel: boolean
  derived: boolean
  provNote: string | undefined
}

/** A derived provenance entry counts as "derived" unless it only records the regulation check. */
export function derivedProv(provs: readonly Prov[] | undefined): Prov | undefined {
  return provs?.find((p) => p.kind === "derived" && !/withinRegulation/i.test(p.note ?? ""))
}

export function buildViews(file: ChannelFile): ChannelView[] {
  const byDesignator = new Map<string, Channel>()
  for (const c of file.channels) byDesignator.set(c.designator, c)
  const fileDerived = derivedProv(file.prov)
  return file.channels.map((c) => {
    const partner = c.inputOf ? byDesignator.get(c.inputOf) : undefined
    const outputHz = c.inputOf ? partner?.freqHz : c.freqHz
    const inputHz = c.inputOf ? c.freqHz : c.inputHz
    const shiftHz =
      c.shiftHz ??
      (outputHz !== undefined && inputHz !== undefined && c.kind === "repeater"
        ? inputHz - outputHz
        : undefined)
    const dp = derivedProv(c.prov) ?? fileDerived
    return {
      id: c.id,
      channel: c,
      designator: c.designator,
      legacy: c.legacy ?? [],
      kind: c.kind,
      outputHz,
      inputHz,
      shiftHz,
      ctcssHz: c.ctcssHz,
      modes: c.modes,
      usage: c.usage,
      segmentId: c.segmentId,
      isInputCell: !!c.inputOf,
      inputOf: c.inputOf,
      status: c.status ?? "active",
      outsideRatel: c.withinRegulation === false,
      derived: !!dp,
      provNote: dp?.note,
    }
  })
}

export function matchesKind(v: ChannelView, kind: KindFilter): boolean {
  switch (kind) {
    case "all":
      return true
    case "digital":
      return v.kind === "digital" || v.kind === "link"
    default:
      return v.kind === kind
  }
}

export interface ChannelFilter {
  kind: KindFilter
  segmentId?: string | undefined
}

export function filterChannels(views: readonly ChannelView[], f: ChannelFilter): ChannelView[] {
  return views.filter(
    (v) => matchesKind(v, f.kind) && (!f.segmentId || v.segmentId === f.segmentId),
  )
}

/** Per-tab counts honouring the segment filter. */
export function kindCounts(
  views: readonly ChannelView[],
  segmentId?: string,
): Record<KindFilter, number> {
  const out: Record<KindFilter, number> = { all: 0, simplex: 0, repeater: 0, digital: 0, spot: 0 }
  for (const k of KIND_TABS) out[k] = filterChannels(views, { kind: k, segmentId }).length
  return out
}

/** Signed shift with a real minus sign: "+1.6 MHz", "−600 kHz". */
export function formatShift(shiftHz: number, format: (hz: number) => string): string {
  if (shiftHz === 0) return format(0)
  return `${shiftHz < 0 ? "−" : "+"}${format(Math.abs(shiftHz))}`
}

/** Output/input pair that the segment bar should draw for a row, if any. */
export function linkOf(v: ChannelView): { outputHz?: number; inputHz?: number } | undefined {
  if (v.kind !== "repeater") return undefined
  const link: { outputHz?: number; inputHz?: number } = {}
  if (v.outputHz !== undefined) link.outputHz = v.outputHz
  if (v.inputHz !== undefined) link.inputHz = v.inputHz
  return link
}
