import { Badge } from "@/components/ui/badge"
import { useT } from "@/i18n"
import type { ChannelView } from "./channels"

/** Outside-RATEL-range, status and derived-provenance badges for one channel. */
export function ChannelFlags({ view }: { view: ChannelView }) {
  const t = useT()
  return (
    <span className="flex flex-wrap gap-1">
      {view.outsideRatel && (
        <Badge variant="destructive" title={t.bandView.flagOutsideHint} data-flag="outside">
          {t.bandView.flagOutside}
        </Badge>
      )}
      {view.status === "unavailable" && (
        <Badge
          variant="outline"
          className="border-red-600/50 text-red-700 dark:border-red-400/40 dark:text-red-300"
          data-flag="unavailable"
        >
          {t.bandView.flagUnavailable}
        </Badge>
      )}
      {view.status === "reserved" && (
        <Badge
          variant="outline"
          className="border-amber-600/50 text-amber-700 dark:border-amber-400/40 dark:text-amber-300"
          data-flag="reserved"
        >
          {t.bandView.flagReserved}
        </Badge>
      )}
      {view.derived && (
        <Badge
          variant="outline"
          className="text-muted-foreground"
          title={view.provNote ?? t.bandView.flagDerivedHint}
          data-flag="derived"
        >
          {t.bandView.flagDerived}
        </Badge>
      )}
    </span>
  )
}
