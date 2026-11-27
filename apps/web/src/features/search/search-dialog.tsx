import { useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate } from "react-router"
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { formatHz, parseQuery } from "@/data/freq"
import { getFootnotes, getSearch } from "@/data/loaders"
import { resolveQuery, type SearchData, type SearchResult } from "@/data/search"
import { pickText } from "@/data/text"
import { useRootData } from "@/features/shared/use-root-data"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"
import { XIcon } from "lucide-react"
import { useSearchUi } from "./search-ui"

const KIND_ORDER: SearchResult["kind"][] = ["frequency", "band", "channel", "footnote", "decade"]

type Index = { status: "loading" } | { status: "error" } | { status: "ready"; data: SearchData }

function useSearchData(): Index {
  const root = useRootData()
  const lang = usePrefs((s) => s.language)
  const [file, setFile] = useState<Awaited<ReturnType<typeof getSearch>> | "error" | undefined>()
  useEffect(() => {
    let live = true
    getSearch().then(
      (f) => live && setFile(f),
      () => live && setFile("error"),
    )
    return () => {
      live = false
    }
  }, [])
  return useMemo<Index>(() => {
    if (!file) return { status: "loading" }
    if (file === "error") return { status: "error" }
    return {
      status: "ready",
      data: {
        manifest: root.manifest,
        hamBands: root.hamBands,
        search: file,
        loadFootnotes: getFootnotes,
        lang,
      },
    }
  }, [file, root, lang])
}

/** Resolves the query against the index; `results` is undefined while a lookup is pending. */
function useResults(query: string, index: Index): SearchResult[] | undefined {
  const [state, setState] = useState<{ key: string; results: SearchResult[] } | undefined>()
  const data = index.status === "ready" ? index.data : undefined
  const key = `${query}\u0000${data?.lang}`
  useEffect(() => {
    if (!data) return
    let live = true
    resolveQuery(parseQuery(query), data).then(
      (results) => live && setState({ key, results }),
      () => live && setState({ key, results: [] }),
    )
    return () => {
      live = false
    }
  }, [query, data, key])
  if (!data) return undefined
  return state?.key === key ? state.results : undefined
}

function itemValue(r: SearchResult): string {
  return `${r.kind}|${r.href}|${r.label}`
}

export default function SearchDialog() {
  const t = useT()
  const open = useSearchUi((s) => s.open)
  const setOpen = useSearchUi((s) => s.setOpen)
  const navigate = useNavigate()
  const location = useLocation()
  const { hamBands } = useRootData()
  const lang = usePrefs((s) => s.language)
  const [query, setQuery] = useState("")
  const [picked, setPicked] = useState({ forFirst: "", value: "" })
  const index = useSearchData()
  const results = useResults(query, index)
  const trimmed = query.trim()
  const parsed = useMemo(() => parseQuery(query), [query])

  const groups = useMemo(() => {
    const out = new Map<SearchResult["kind"], SearchResult[]>()
    for (const r of results ?? []) out.set(r.kind, [...(out.get(r.kind) ?? []), r])
    return KIND_ORDER.filter((k) => out.has(k)).map((k) => [k, out.get(k)!] as const)
  }, [results])

  const firstValue = groups[0]?.[1][0] ? itemValue(groups[0][1][0]) : ""
  // Selection resets to the first result whenever the result set changes.
  const selected = picked.forFirst === firstValue ? picked.value : firstValue

  const close = (next: boolean) => {
    setOpen(next)
    if (!next) setQuery("")
  }

  const go = (r: SearchResult) => {
    if (r.href.startsWith("?")) {
      const sp = new URLSearchParams(location.search)
      for (const [k, v] of new URLSearchParams(r.href)) sp.set(k, v)
      void navigate({ pathname: location.pathname, search: `?${sp.toString()}` })
    } else {
      void navigate(r.href)
    }
    close(false)
  }

  const detail = (r: SearchResult): string | undefined => {
    if (r.kind === "channel") {
      const id = /^\/band\/([^?]+)/.exec(r.href)?.[1]
      const band = hamBands.bands.find((b) => b.id === id)
      return `${band ? pickText(band.name, lang) : id} · ${formatHz(r.hz ?? 0)}`
    }
    if (r.kind === "footnote") return t.search.footnoteKind(r.detail ?? "")
    return r.detail
  }

  const channelCount = results?.filter((r) => r.kind === "channel").length ?? 0
  let body: React.ReactNode
  if (index.status === "error") {
    body = <p className="text-destructive px-3 py-6 text-center text-sm">{t.search.loadError}</p>
  } else if (!trimmed) {
    body = (
      <div className="space-y-2 px-3 py-4 text-sm">
        <p className="text-muted-foreground text-xs font-medium">{t.search.hintTitle}</p>
        <ul className="space-y-1">
          {t.search.hints.map(([example, what]) => (
            <li key={example} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQuery(example)}
                className="bg-muted hover:bg-accent min-h-8 rounded px-2 font-mono text-xs"
              >
                {example}
              </button>
              <span className="text-muted-foreground">{what}</span>
            </li>
          ))}
        </ul>
      </div>
    )
  } else if (index.status === "loading" || results === undefined) {
    body = <p className="text-muted-foreground px-3 py-6 text-center text-sm">{t.search.loading}</p>
  } else if (results.length === 0) {
    body = (
      <p className="text-muted-foreground px-3 py-6 text-center text-sm" data-testid="search-empty">
        {parsed.type === "invalid" ? t.search.invalid(trimmed) : t.search.noResults(trimmed)}
      </p>
    )
  } else {
    body = (
      <>
        {channelCount > 1 && (
          <p className="text-muted-foreground px-3 pt-2 text-xs">
            {t.search.ambiguous(channelCount)}
          </p>
        )}
        {groups.map(([kind, items]) => (
          <CommandGroup key={kind} heading={t.search.groups[kind]}>
            {items.map((r) => (
              <CommandItem
                key={itemValue(r)}
                value={itemValue(r)}
                onSelect={() => go(r)}
                data-result-kind={r.kind}
                className="flex-wrap gap-x-2 gap-y-0"
              >
                <span className="font-medium tabular-nums">{r.label}</span>
                <span className="text-muted-foreground min-w-0 text-xs">{detail(r)}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </>
    )
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        showCloseButton={false}
        aria-describedby="search-description"
        className="top-0 left-0 flex h-svh max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 sm:top-[12%] sm:left-1/2 sm:h-auto sm:max-w-xl sm:-translate-x-1/2 sm:rounded-xl"
      >
        <DialogTitle className="sr-only">{t.search.title}</DialogTitle>
        <DialogDescription id="search-description" className="sr-only">
          {t.search.description}
        </DialogDescription>
        <Command
          shouldFilter={false}
          loop
          value={selected}
          onValueChange={(value) => setPicked({ forFirst: firstValue, value })}
          label={t.search.title}
          className="min-h-0 flex-1 rounded-none! p-0 sm:rounded-xl!"
        >
          <div className="flex items-center gap-1 p-1 pr-2">
            <div className="min-w-0 flex-1">
              <CommandInput
                value={query}
                onValueChange={setQuery}
                placeholder={t.search.placeholder}
                aria-label={t.header.searchLabel}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
              />
            </div>
            <DialogClose asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t.search.close}
                className="sm:hidden"
              >
                <XIcon />
              </Button>
            </DialogClose>
          </div>
          <CommandList className="max-h-none flex-1 sm:max-h-96">{body}</CommandList>
        </Command>
        <div role="status" aria-live="polite" className="sr-only">
          {results && trimmed ? t.search.count(results.length) : ""}
        </div>
      </DialogContent>
    </Dialog>
  )
}
