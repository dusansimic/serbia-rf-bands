import { Link, useParams } from "react-router"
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
  return (
    <Page title={t.home.title}>
      <p className="text-muted-foreground">{t.home.intro}</p>
      <p className="text-sm">
        <Link className="underline" to="/d/3">
          /d/3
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
  const { decade } = useParams()
  return (
    <Page title={`${t.decade.title} ${decade}`}>
      <p className="text-muted-foreground">Placeholder</p>
    </Page>
  )
}

export function RangePage() {
  const t = useT()
  const { decade, rangeId } = useParams()
  return (
    <Page title={`${t.decade.title} ${decade} / ${t.decade.rangeTitle} ${rangeId}`}>
      <p className="text-muted-foreground">Placeholder</p>
    </Page>
  )
}

export function BandPage() {
  const t = useT()
  const { bandId } = useParams()
  return (
    <Page title={`${t.band.title} ${bandId}`}>
      <p className="text-muted-foreground">Placeholder</p>
    </Page>
  )
}

export function AboutPage() {
  const t = useT()
  return (
    <Page title={t.about.title}>
      <p className="text-muted-foreground">{t.about.disclaimer}</p>
    </Page>
  )
}
