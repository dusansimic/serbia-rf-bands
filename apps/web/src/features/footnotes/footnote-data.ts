import { useEffect, useState } from "react"
import { getFootnotes } from "@/data/loaders"
import type { Footnote } from "@/data/types.gen"

export type FootnoteKind = Footnote["kind"]

/** "SRB34AA" -> srb, "ECA12" -> eca, everything else (5.149) -> itu. */
export function footnoteKind(id: string): FootnoteKind {
  const up = id.toUpperCase()
  if (up.startsWith("SRB")) return "srb"
  if (up.startsWith("ECA")) return "eca"
  return "itu"
}

export type FootnoteState =
  | { status: "idle" | "loading" }
  | { status: "ready"; footnote: Footnote | null }
  | { status: "error" }

interface Result {
  id: string
  state: FootnoteState
}

/** Lazy-loads footnotes/<kind>.json (cached by getJson) and returns the footnote for `id`. */
export function useFootnote(id: string | null, enabled = true): FootnoteState {
  const [result, setResult] = useState<Result | null>(null)
  useEffect(() => {
    if (!id || !enabled) return
    let live = true
    getFootnotes(footnoteKind(id))
      .then((file) => {
        if (live)
          setResult({ id, state: { status: "ready", footnote: file.footnotes[id] ?? null } })
      })
      .catch(() => {
        if (live) setResult({ id, state: { status: "error" } })
      })
    return () => {
      live = false
    }
  }, [id, enabled])
  if (!id || !enabled) return { status: "idle" }
  return result?.id === id ? result.state : { status: "loading" }
}
