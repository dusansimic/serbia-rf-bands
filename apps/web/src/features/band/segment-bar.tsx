import { formatHz } from "@/data/freq"
import type { HamBand, Segment } from "@/data/types.gen"
import { pickText } from "@/data/text"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"
import { cn } from "cn"
import { familyColor } from "./modes"

export interface BarLink {
  outputHz?: number | undefined
  inputHz?: number | undefined
}

interface Props {
  band: HamBand
  activeSegmentId: string | undefined
  onSelect: (segment: Segment) => void
  markerHz: number | undefined
  link: BarLink | undefined
}

/** Linear band plan: segments coloured by mode family, spots and ?f marker, repeater link. */
export function SegmentBar({ band, activeSegmentId, onSelect, markerHz, link }: Props) {
  const t = useT()
  const lang = usePrefs((s) => s.language)
  const span = band.highHz - band.lowHz
  const pct = (hz: number) => Math.min(100, Math.max(0, ((hz - band.lowHz) / span) * 100))
  const inBand = (hz: number | undefined): hz is number =>
    hz !== undefined && hz >= band.lowHz && hz <= band.highHz
  const marker = inBand(markerHz) ? markerHz : undefined
  const outHz = inBand(link?.outputHz) ? link?.outputHz : undefined
  const inHz = inBand(link?.inputHz) ? link?.inputHz : undefined

  return (
    <div className="pb-1" data-testid="segment-bar">
      <div className="relative h-6" aria-hidden="true">
        {band.spots.map((s) => (
          <span
            key={`${s.freqHz}-${s.kind}`}
            title={`${pickText(s.label, lang)} · ${formatHz(s.freqHz)}`}
            className="absolute bottom-0 size-2 -translate-x-1/2 rotate-45 border border-white bg-black"
            style={{ left: `${pct(s.freqHz)}%` }}
          />
        ))}
        {marker !== undefined && (
          <span
            className="absolute top-0 -translate-x-1/2 rounded-sm bg-yellow-300 px-1 text-[10px] leading-4 font-medium whitespace-nowrap text-black"
            style={{ left: `clamp(2rem, ${pct(marker)}%, calc(100% - 2rem))` }}
          >
            {formatHz(marker)}
          </span>
        )}
      </div>
      <div className="relative">
        <div
          role="group"
          aria-label={t.bandView.barLabel}
          className="relative h-10 overflow-hidden rounded-md border bg-zinc-950"
        >
          {band.segments.map((seg) => {
            const active = seg.id === activeSegmentId
            const left = pct(seg.lowHz)
            const width = Math.max(pct(seg.highHz) - left, 0)
            const label = `${formatHz(seg.lowHz)}–${formatHz(seg.highHz)}: ${pickText(seg.usage, lang) || t.bandView.noUsage}`
            return (
              <button
                key={seg.id}
                type="button"
                aria-label={label}
                aria-pressed={active}
                title={label}
                data-segment-id={seg.id}
                onClick={() => onSelect(seg)}
                className={cn(
                  "absolute inset-y-0 min-w-[3px] border-r border-black/70 outline-offset-[-3px] transition-opacity focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-(--focus-ring)",
                  activeSegmentId && !active && "opacity-40",
                  active && "z-10 outline-2 outline-(--focus-ring)",
                )}
                style={{
                  left: `${left}%`,
                  width: `${width}%`,
                  backgroundColor: familyColor(seg.modes),
                }}
              />
            )
          })}
        </div>
        {marker !== undefined && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-6 bottom-0 w-px bg-yellow-300"
            style={{ left: `${pct(marker)}%` }}
          />
        )}
        <div className="relative mt-1 h-7" aria-hidden={link ? undefined : true}>
          {(outHz !== undefined || inHz !== undefined) && (
            <div
              role="img"
              aria-label={t.bandView.link}
              data-testid="repeater-link"
              className="absolute inset-0"
            >
              {outHz !== undefined && inHz !== undefined && (
                <span
                  className="absolute top-1.5 h-0.5 bg-white"
                  style={{
                    left: `${Math.min(pct(outHz), pct(inHz))}%`,
                    width: `${Math.abs(pct(outHz) - pct(inHz))}%`,
                  }}
                />
              )}
              {outHz !== undefined && (
                <span
                  className="absolute top-0 -translate-x-1/2 text-center text-[10px] leading-3"
                  style={{ left: `${pct(outHz)}%` }}
                >
                  <span className="mx-auto mb-px block size-2.5 rounded-full bg-white" />
                  {t.bandView.out}
                </span>
              )}
              {inHz !== undefined && (
                <span
                  className="absolute top-0 -translate-x-1/2 text-center text-[10px] leading-3"
                  style={{ left: `${pct(inHz)}%` }}
                >
                  <span className="mx-auto mb-px block size-2.5 rounded-full border-2 border-white bg-black" />
                  {t.bandView.in}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="text-muted-foreground flex justify-between text-xs">
        <span>{formatHz(band.lowHz)}</span>
        <span>{formatHz(band.highHz)}</span>
      </div>
    </div>
  )
}
