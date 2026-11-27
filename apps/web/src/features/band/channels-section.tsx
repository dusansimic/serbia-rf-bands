import { useEffect, useMemo, useState } from "react"
import { XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatRangeHz } from "@/data/freq"
import type { ChannelFile, HamBand } from "@/data/types.gen"
import { useT } from "@/i18n"
import { ChannelTable } from "./channel-table"
import {
  KIND_TABS,
  buildViews,
  filterChannels,
  kindCounts,
  linkOf,
  type ChannelView,
  type KindFilter,
} from "./channels"
import type { BarLink } from "./segment-bar"

interface Props {
  band: HamBand
  file: ChannelFile
  kind: KindFilter
  segmentId: string | undefined
  highlightHz: number | undefined
  onKind: (kind: KindFilter) => void
  onClearSegment: () => void
  onLink: (link: BarLink | undefined) => void
}

export function ChannelsSection({
  band,
  file,
  kind,
  segmentId,
  highlightHz,
  onKind,
  onClearSegment,
  onLink,
}: Props) {
  const t = useT()
  const all = useMemo(() => buildViews(file), [file])
  const counts = useMemo(() => kindCounts(all, segmentId), [all, segmentId])
  const rows = useMemo(() => filterChannels(all, { kind, segmentId }), [all, kind, segmentId])
  const segment = band.segments.find((s) => s.id === segmentId)

  const [hoverId, setHoverId] = useState<string | undefined>()
  const [pinnedId, setPinnedId] = useState<string | undefined>()
  const activeId = hoverId ?? pinnedId
  const active: ChannelView | undefined = useMemo(
    () => (activeId ? all.find((v) => v.id === activeId) : undefined),
    [all, activeId],
  )
  const activeLink = active ? linkOf(active) : undefined
  useEffect(() => {
    onLink(activeLink)
    return () => onLink(undefined)
  }, [activeLink, onLink])

  const onActive = (id: string | undefined, pinned: boolean) => {
    if (pinned) setPinnedId((p) => (p === id ? undefined : id))
    else setHoverId(id)
  }

  return (
    <section id="channels" aria-labelledby="channels-title" className="scroll-mt-28 space-y-3">
      <h2 id="channels-title" className="text-lg font-semibold">
        {t.bandView.channelsTitle}{" "}
        <span className="text-muted-foreground text-sm font-normal">({rows.length})</span>
      </h2>
      <Tabs value={kind} onValueChange={(v) => onKind(v as KindFilter)} className="gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="max-w-full overflow-x-auto">
            <TabsList aria-label={t.bandView.channelType}>
              {KIND_TABS.filter((k) => k === "all" || counts[k] > 0 || k === kind).map((k) => (
                <TabsTrigger key={k} value={k} className="min-h-8 px-3">
                  {t.bandView.tabs[k]}
                  <span className="text-muted-foreground text-xs">{counts[k]}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {segment && (
            <Button type="button" variant="outline" size="sm" onClick={onClearSegment}>
              {formatRangeHz(segment.lowHz, segment.highHz)}
              <XIcon />
              <span className="sr-only">{t.bandView.clearSegment}</span>
            </Button>
          )}
        </div>
        <TabsContent value={kind}>
          <ChannelTable
            views={rows}
            highlightHz={highlightHz}
            activeId={activeId}
            pinnedId={pinnedId}
            onActive={onActive}
          />
        </TabsContent>
      </Tabs>
    </section>
  )
}
