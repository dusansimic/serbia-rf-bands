import { Link, useLoaderData } from "react-router"
import type { AboutData, BandData, DecadeData, RangeData, RootData } from "@/data/loaders"
import { useT } from "@/i18n"

function Page({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children}
    </section>
  )
}

export function HomePage() {
  const t = useT()
  const { manifest, overview, hamBands } = useLoaderData() as RootData
  return (
    <Page title={t.home.title}>
      <p className="text-muted-foreground">{t.home.intro}</p>
      <p className="text-sm text-muted-foreground">
        {manifest.decades.length} decades · {overview.ranges.length} ranges ·{" "}
        {hamBands.bands.length} ham bands
      </p>
      <p className="text-sm">
        <Link className="underline" to="/d/hf">
          /d/hf
        </Link>{" "}
        ·{" "}
        <Link className="underline" to="/band/2m">
          /band/2m
        </Link>
      </p>
    </Page>
  )
}

export function DecadePage() {
  const t = useT()
  const { decade, alloc } = useLoaderData() as DecadeData
  return (
    <Page title={`${t.decade.title} ${decade.id}`}>
      <p className="text-muted-foreground">Placeholder · {alloc.ranges.length} ranges</p>
    </Page>
  )
}

export function RangePage() {
  const t = useT()
  const { decade, range } = useLoaderData() as RangeData
  return (
    <Page title={`${t.decade.title} ${decade.id} / ${t.decade.rangeTitle} ${range.id}`}>
      <p className="text-muted-foreground">
        Placeholder · {range.label} · {range.allocations.length} allocations
      </p>
    </Page>
  )
}

export function BandPage() {
  const t = useT()
  const { band, channels } = useLoaderData() as BandData
  return (
    <Page title={`${t.band.title} ${band.id}`}>
      <p className="text-muted-foreground">
        Placeholder · {band.segments.length} segments · {channels?.channels.length ?? 0} channels
      </p>
    </Page>
  )
}

export function AboutPage() {
  const t = useT()
  const { manifest } = useLoaderData() as AboutData
  return (
    <Page title={t.about.title}>
      <p className="text-sm text-muted-foreground">
        Data v{manifest.dataVersion} · {Object.keys(manifest.sources).length} sources
      </p>
      <p className="text-muted-foreground">{t.about.disclaimer}</p>
    </Page>
  )
}
