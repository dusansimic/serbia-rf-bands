import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { pickText } from "@/data/text"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"
import { footnoteKind, useFootnote } from "./footnote-data"

/** Id + kind badge + text (current language with fallback) + retired note. */
export function FootnoteContent({ id, enabled = true }: { id: string; enabled?: boolean }) {
  const t = useT()
  const lang = usePrefs((s) => s.language)
  const state = useFootnote(id, enabled)
  const kind = footnoteKind(id)
  const fn = state.status === "ready" ? state.footnote : null
  return (
    <div className="space-y-2 text-sm" data-footnote-id={id}>
      <div className="flex items-center gap-2">
        <span className="font-semibold">{id}</span>
        <Badge variant="outline" title={t.footnote.kindNames[kind]}>
          {t.footnote.kinds[kind]}
        </Badge>
      </div>
      {state.status === "ready" && fn && (
        <>
          <p className="leading-relaxed">{pickText(fn.text, lang)}</p>
          {fn.retired && <p className="text-muted-foreground text-xs">{t.footnote.retired}</p>}
        </>
      )}
      {state.status === "ready" && !fn && (
        <p className="text-muted-foreground">{t.footnote.missing}</p>
      )}
      {state.status === "error" && <p className="text-destructive">{t.footnote.error}</p>}
      {(state.status === "loading" || state.status === "idle") && (
        <div role="status" aria-label={t.footnote.loading} className="space-y-1.5">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      )}
    </div>
  )
}
