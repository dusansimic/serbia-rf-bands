import { useState } from "react"
import { cn } from "cn"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { getFootnotes } from "@/data/loaders"
import { useIsMobile } from "@/features/shared/use-media-query"
import { useT } from "@/i18n"
import { FootnoteContent } from "./footnote-content"
import { footnoteKind } from "./footnote-data"

const badgeClass =
  "inline-flex min-h-6 min-w-6 items-center justify-center rounded-sm border px-1.5 text-[11px] leading-4 font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-(--focus-ring) md:min-h-5"

/** Footnote id as a badge: popover on desktop, nested drawer on mobile. Text loads lazily. */
export function FootnoteBadge({ id, className }: { id: string; className?: string }) {
  const t = useT()
  const mobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const warm = () => void getFootnotes(footnoteKind(id)).catch(() => {})

  const trigger = (
    <button
      type="button"
      className={cn(badgeClass, className)}
      aria-label={t.footnote.open(id)}
      onPointerEnter={warm}
      onFocus={warm}
      onClick={mobile ? () => setOpen(true) : undefined}
    >
      {id}
    </button>
  )

  if (mobile) {
    return (
      <>
        {trigger}
        <Drawer open={open} onOpenChange={setOpen} nested>
          <DrawerContent className="max-h-[80vh]">
            <DrawerHeader className="text-left">
              <DrawerTitle>{t.footnote.title}</DrawerTitle>
              <DrawerDescription className="sr-only">{t.footnote.open(id)}</DrawerDescription>
            </DrawerHeader>
            <div className="overflow-y-auto px-4 pb-6">
              <FootnoteContent id={id} enabled={open} />
            </div>
          </DrawerContent>
        </Drawer>
      </>
    )
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent className="max-h-80 w-96 max-w-[calc(100vw-2rem)] overflow-y-auto">
        <FootnoteContent id={id} enabled={open} />
      </PopoverContent>
    </Popover>
  )
}

export function FootnoteBadges({ ids, className }: { ids: string[]; className?: string }) {
  if (ids.length === 0) return null
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      {ids.map((id) => (
        <FootnoteBadge key={id} id={id} />
      ))}
    </span>
  )
}
