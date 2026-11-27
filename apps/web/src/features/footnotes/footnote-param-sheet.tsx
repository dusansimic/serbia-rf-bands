import { ResponsiveSheet } from "@/features/shared/responsive-sheet"
import { useViewParams } from "@/features/shared/view-params"
import { useT } from "@/i18n"
import { FootnoteContent } from "./footnote-content"

/** Opens a footnote drawer/sheet when `?fn=<id>` is present on any page (search links use it). */
export function FootnoteParamSheet() {
  const { fn: rawFn, update } = useViewParams()
  const fn = rawFn?.toUpperCase()
  const t = useT()
  if (!fn) return null
  return (
    <ResponsiveSheet
      open
      onOpenChange={(open) => {
        if (!open) update({ fn: null }, { replace: true })
      }}
      title={t.footnote.title}
      description={t.footnote.open(fn)}
    >
      <FootnoteContent id={fn} />
    </ResponsiveSheet>
  )
}
