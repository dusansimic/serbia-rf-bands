import { cn } from "cn"
import { groupColor, groupOf, serviceName } from "./groups"
import { useRootData } from "./use-root-data"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"

/** Primary: solid group colour + CAPS label. Secondary: outlined, mixed-case. */
export function ServiceChip({
  service,
  primary,
  className,
}: {
  service: string
  primary: boolean
  className?: string
}) {
  const { manifest } = useRootData()
  const lang = usePrefs((s) => s.language)
  const t = useT()
  const color = groupColor(manifest, groupOf(manifest, service))
  const name = serviceName(manifest, service, lang)
  return (
    <span
      data-primary={primary}
      className={cn(
        "inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[11px] leading-4 font-medium",
        primary ? "tracking-wide text-black uppercase" : "bg-transparent",
        className,
      )}
      style={
        primary ? { backgroundColor: color, borderColor: color } : { borderColor: color, color }
      }
    >
      {name}
      <span className="sr-only"> ({primary ? t.common.primary : t.common.secondary})</span>
    </span>
  )
}
