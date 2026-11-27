import { designatorKey, formatHz, parseQuery, type FreqQuery, type Query } from "./freq"
import { findDecade, findHamBand } from "./selectors"
import { pickText } from "./text"
import type { FootnoteFile, HamBandsFile, Manifest, SearchFile } from "./types.gen"

export interface SearchResult {
  kind: "frequency" | "band" | "channel" | "footnote" | "decade"
  label: string
  detail?: string
  /** Router target. Footnotes use a search-only `?fn=<id>` relative link (opens the drawer on the current page). */
  href: string
  hz?: number
}

export interface SearchData {
  manifest: Manifest
  hamBands: HamBandsFile
  search: SearchFile
  loadFootnotes: (kind: "itu" | "eca" | "srb") => Promise<FootnoteFile>
  lang?: "en" | "sr-Latn"
}

function frequencyResults(q: FreqQuery, d: SearchData): SearchResult[] {
  const { hz } = q
  const lang = d.lang ?? "en"
  const band = findHamBand(d.hamBands.bands, hz)
  if (band) {
    return [
      {
        kind: "frequency",
        label: formatHz(hz),
        detail: pickText(band.name, lang),
        href: `/band/${band.id}?f=${hz}`,
        hz,
      },
    ]
  }
  const decade = findDecade(d.manifest.decades, hz)
  if (!decade) return []
  return [
    {
      kind: "frequency",
      label: formatHz(hz),
      detail: pickText(decade.name, lang),
      href: `/d/${decade.id}?f=${hz}`,
      hz,
    },
  ]
}

function bandResult(id: string, d: SearchData): SearchResult | undefined {
  const band = d.hamBands.bands.find((b) => b.id === id.toLowerCase())
  if (!band) return undefined
  return {
    kind: "band",
    label: pickText(band.name, d.lang ?? "en"),
    detail: `${formatHz(band.lowHz)}–${formatHz(band.highHz)}`,
    href: `/band/${band.id}`,
  }
}

let indexCache: { src: SearchFile; map: Map<string, SearchFile["entries"]> } | undefined

function designatorIndex(search: SearchFile) {
  if (indexCache?.src === search) return indexCache.map
  const map = new Map<string, SearchFile["entries"]>()
  for (const e of search.entries) {
    if (e[1] === "band") continue
    const k = designatorKey(e[0])
    const arr = map.get(k)
    if (arr) arr.push(e)
    else map.set(k, [e])
  }
  indexCache = { src: search, map }
  return map
}

/** Resolves a parsed query to navigable results. Empty list = no match. */
export async function resolveQuery(query: Query, d: SearchData): Promise<SearchResult[]> {
  switch (query.type) {
    case "empty":
    case "invalid":
      return []
    case "freq":
      return frequencyResults(query, d)
    case "band": {
      const r = bandResult(query.id, d)
      if (r) return [r]
      return query.alt ? frequencyResults(query.alt, d) : []
    }
    case "decade": {
      const dec = d.manifest.decades.find((x) => x.id === query.id)
      if (!dec) return []
      return [
        {
          kind: "decade",
          label: pickText(dec.name, d.lang ?? "en"),
          detail: `${formatHz(dec.lowHz)}–${formatHz(dec.highHz)}`,
          href: `/d/${dec.id}`,
        },
      ]
    }
    case "designator": {
      const seen = new Set<string>()
      const out: SearchResult[] = []
      const entries = designatorIndex(d.search).get(query.key) ?? []
      for (const [key, entryKind, bandId, freqHz] of entries) {
        const id = `${key}|${bandId}|${freqHz}`
        if (seen.has(id)) continue
        seen.add(id)
        out.push({
          kind: "channel",
          label: entryKind === "legacy" ? `${key.toUpperCase()} (legacy)` : key.toUpperCase(),
          detail: `${bandId} · ${formatHz(freqHz)}`,
          href: `/band/${bandId}?f=${freqHz}`,
          hz: freqHz,
        })
      }
      return out
    }
    case "footnote": {
      const kind = query.id.startsWith("SRB") ? "srb" : query.id.startsWith("ECA") ? "eca" : "itu"
      const file = await d.loadFootnotes(kind)
      if (file.footnotes[query.id]) {
        return [
          {
            kind: "footnote",
            label: query.id,
            detail: kind.toUpperCase(),
            href: `?fn=${query.id}`,
          },
        ]
      }
      return query.alt ? frequencyResults(query.alt, d) : []
    }
  }
}

/** parseQuery + resolveQuery. */
export function search(input: string, d: SearchData): Promise<SearchResult[]> {
  return resolveQuery(parseQuery(input), d)
}
