import type { LoaderFunctionArgs } from "react-router"
import { DATA_VERSION, getJson } from "./cache"
import type {
  AllocationFile,
  AllocationRange,
  ChannelFile,
  DecadeInfo,
  FootnoteFile,
  HamBand,
  HamBandsFile,
  Manifest,
  OverviewFile,
  SearchFile,
} from "./types.gen"

export async function getManifest(): Promise<Manifest> {
  const m = await getJson<Manifest>("manifest.json")
  if (import.meta.env.DEV && m.dataVersion !== DATA_VERSION) {
    throw new Error(`manifest.dataVersion ${m.dataVersion} != expected ${DATA_VERSION}`)
  }
  return m
}
export const getOverview = () => getJson<OverviewFile>("overview.json")
export const getSearch = () => getJson<SearchFile>("search.json")
export const getHamBands = () => getJson<HamBandsFile>("ham/bands.json")
export const getAlloc = (decade: DecadeInfo) => getJson<AllocationFile>(decade.file)
export const getFootnotes = (kind: "itu" | "eca" | "srb") =>
  getJson<FootnoteFile>(`footnotes/${kind}.json`)
/** null if the band has no channel plan. */
export const getChannels = (band: HamBand) =>
  band.channelsRef ? getJson<ChannelFile>(band.channelsRef) : Promise.resolve(null)

function notFound(what: string): never {
  throw new Response(`${what} not found`, { status: 404, statusText: "Not Found" })
}

export interface RootData {
  manifest: Manifest
  overview: OverviewFile
  hamBands: HamBandsFile
}
export interface DecadeData extends RootData {
  decade: DecadeInfo
  alloc: AllocationFile
}
export interface RangeData extends DecadeData {
  range: AllocationRange
}
export interface BandData extends RootData {
  band: HamBand
  channels: ChannelFile | null
}
export interface AboutData {
  manifest: Manifest
}

/** App-start data (route id "root"): header, strip, search and home all use it. */
export async function rootLoader(): Promise<RootData> {
  const [manifest, overview, hamBands] = await Promise.all([
    getManifest(),
    getOverview(),
    getHamBands(),
  ])
  return { manifest, overview, hamBands }
}

export async function decadeLoader({ params }: LoaderFunctionArgs): Promise<DecadeData> {
  const root = await rootLoader()
  const decade = root.manifest.decades.find((d) => d.id === params.decade)
  if (!decade) notFound("Decade")
  return { ...root, decade, alloc: await getAlloc(decade) }
}

export async function rangeLoader(args: LoaderFunctionArgs): Promise<RangeData> {
  const data = await decadeLoader(args)
  const range = data.alloc.ranges.find((r) => r.id === args.params.rangeId)
  if (!range) notFound("Range")
  return { ...data, range }
}

export async function bandLoader({ params }: LoaderFunctionArgs): Promise<BandData> {
  const root = await rootLoader()
  const band = root.hamBands.bands.find((b) => b.id === params.bandId)
  if (!band) notFound("Band")
  return { ...root, band, channels: await getChannels(band) }
}

export async function aboutLoader(): Promise<AboutData> {
  return { manifest: await getManifest() }
}
