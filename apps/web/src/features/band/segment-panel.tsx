import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { formatHz, formatRangeHz } from "@/data/freq"
import { pickText } from "@/data/text"
import type { Manifest, Segment } from "@/data/types.gen"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"
import { FAMILY_COLOR, modeFamily } from "./modes"
import { useIsMobile } from "@/features/shared/use-media-query"

interface Props {
  segment: Segment | undefined
  manifest: Manifest
  channelCount: number | undefined
  onOpenChange: (open: boolean) => void
  onShowChannels: () => void
}

function Details({ segment, manifest, channelCount, onShowChannels }: Omit<Props, "onOpenChange">) {
  const t = useT()
  const lang = usePrefs((s) => s.language)
  if (!segment) return null
  const family = modeFamily(segment.modes)
  return (
    <dl className="space-y-3 text-sm">
      <div>
        <dt className="text-muted-foreground text-xs">{t.bandView.range}</dt>
        <dd>{formatRangeHz(segment.lowHz, segment.highHz)}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground text-xs">{t.bandView.modes}</dt>
        <dd className="flex flex-wrap items-center gap-2">
          <span
            className="inline-block size-3 rounded-sm"
            style={{ backgroundColor: FAMILY_COLOR[family] }}
            aria-hidden="true"
          />
          <span>{t.bandView.families[family]}</span>
          <span className="text-muted-foreground">
            ({segment.modes.map((m) => m.replace("_", " ")).join(", ")})
          </span>
        </dd>
      </div>
      {segment.maxBwHz !== undefined && (
        <div>
          <dt className="text-muted-foreground text-xs">{t.bandView.maxBw}</dt>
          <dd>{formatHz(segment.maxBwHz)}</dd>
        </div>
      )}
      <div>
        <dt className="text-muted-foreground text-xs">{t.bandView.usage}</dt>
        <dd>{pickText(segment.usage, lang) || t.bandView.noUsage}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground text-xs">{t.bandView.sources}</dt>
        <dd>
          <ul className="space-y-0.5">
            {segment.prov.map((p, i) => (
              <li key={i} className="text-xs">
                {pickText(manifest.sources[p.source]?.title, lang) || p.source}
                {p.page !== undefined && (
                  <span className="text-muted-foreground"> · p. {p.page}</span>
                )}
                {p.kind === "derived" && (
                  <span className="text-muted-foreground"> · {t.bandView.flagDerived}</span>
                )}
              </li>
            ))}
          </ul>
        </dd>
      </div>
      {channelCount !== undefined && (
        <Button type="button" variant="outline" className="min-h-8" onClick={onShowChannels}>
          {t.bandView.showChannels} ({channelCount})
        </Button>
      )}
    </dl>
  )
}

/** Segment details: side sheet on >= 768 px, bottom drawer below. */
export function SegmentPanel(props: Props) {
  const t = useT()
  const mobile = useIsMobile()
  const { segment, onOpenChange } = props
  const open = segment !== undefined
  const title = segment ? formatRangeHz(segment.lowHz, segment.highHz) : t.bandView.segmentDetails
  if (mobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[85vh]">
          <DrawerHeader className="text-left">
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{t.bandView.segmentDetails}</DrawerDescription>
          </DrawerHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
            <Details {...props} />
          </div>
        </DrawerContent>
      </Drawer>
    )
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="pr-12">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{t.bandView.segmentDetails}</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          <Details {...props} />
        </div>
      </SheetContent>
    </Sheet>
  )
}
