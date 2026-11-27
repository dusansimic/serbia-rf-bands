import { SearchIcon } from "lucide-react"
import { getSearch } from "@/data/loaders"
import { useT } from "@/i18n"
import { useSearchUi } from "./search-ui"

/** Header search box. Looks like an input, opens the command palette; warms the index on hover/focus. */
export function SearchTrigger() {
  const t = useT()
  const warm = () => void getSearch().catch(() => {})
  return (
    <button
      type="button"
      aria-label={t.header.searchPlaceholder}
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+K Meta+K /"
      onPointerEnter={warm}
      onFocus={warm}
      onClick={() => useSearchUi.getState().setOpen(true)}
      className="border-input bg-background text-muted-foreground hover:bg-muted/40 order-last flex h-9 min-w-0 flex-1 basis-full items-center gap-2 rounded-md border px-3 text-left text-sm sm:order-none sm:basis-0"
    >
      <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{t.header.searchPlaceholder}</span>
      <kbd
        aria-hidden="true"
        className="bg-muted text-muted-foreground hidden rounded border px-1.5 text-xs sm:inline"
      >
        /
      </kbd>
    </button>
  )
}
