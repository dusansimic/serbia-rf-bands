/// <reference types="node" />
import { readFileSync } from "node:fs"
import path from "node:path"
import type { HamBandsFile, Manifest, SearchFile } from "./types.gen"

const root = path.resolve(import.meta.dirname, "../../public/data/v1")

/** Test helper: reads a real data chunk from public/data/v1. */
export function readData<T>(rel: string): T {
  return JSON.parse(readFileSync(path.join(root, rel), "utf8")) as T
}

export function realSearchData() {
  return {
    manifest: readData<Manifest>("manifest.json"),
    hamBands: readData<HamBandsFile>("ham/bands.json"),
    search: readData<SearchFile>("search.json"),
    loadFootnotes: async (kind: "itu" | "eca" | "srb") =>
      readData<import("./types.gen").FootnoteFile>(`footnotes/${kind}.json`),
  }
}
