import { useLoaderData } from "react-router"
import { Badge } from "@/components/ui/badge"
import type { AboutData } from "@/data/loaders"
import { pickText } from "@/data/text"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"

export const SOURCES_MD_URL = "https://github.com/dusansimic/serbia-rf-bands/blob/main/SOURCES.md"

export function AboutPage() {
  const { manifest } = useLoaderData() as AboutData
  const t = useT()
  const lang = usePrefs((s) => s.language)

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{t.about.title}</h1>
        <p
          role="note"
          className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm"
        >
          {t.about.legal}
        </p>
        <p className="text-muted-foreground text-sm">
          {t.about.generated(manifest.generated)} · {t.about.dataVersion(manifest.dataVersion)}
        </p>
      </header>

      <section aria-labelledby="about-sources" className="space-y-3">
        <h2 id="about-sources" className="text-lg font-semibold">
          {t.about.sourcesHeading}
        </h2>
        <p className="text-muted-foreground text-sm">{t.about.sourcesIntro}</p>
        <ul className="space-y-3">
          {Object.entries(manifest.sources).map(([id, s]) => (
            <li key={id} className="bg-card space-y-2 rounded-md border p-3" data-source={id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="min-w-0 font-medium break-words">{pickText(s.title, lang)}</h3>
                <Badge variant="outline" title={s.sha256} className="font-mono">
                  {t.about.hash} {s.sha256.slice(0, 8)}
                </Badge>
              </div>
              <dl className="grid gap-x-3 gap-y-1 text-sm sm:grid-cols-[7rem_1fr]">
                <Item label={t.about.version}>{s.version}</Item>
                <Item label={t.about.issuer}>{s.issuer}</Item>
                <Item label={t.about.supplies}>{s.supplies}</Item>
                <Item label={t.about.licence}>{s.licence}</Item>
              </dl>
              <a
                href={s.url}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex min-h-8 items-center text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-(--focus-ring)"
              >
                {t.about.openSource} ↗
              </a>
            </li>
          ))}
        </ul>
        <a
          href={SOURCES_MD_URL}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex min-h-8 items-center text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-(--focus-ring)"
        >
          {t.about.sourcesMd} ↗
        </a>
      </section>

      <section aria-labelledby="about-licence" className="space-y-2">
        <h2 id="about-licence" className="text-lg font-semibold">
          {t.about.licenceHeading}
        </h2>
        <p className="text-muted-foreground text-sm">{t.about.licenceText}</p>
      </section>
    </div>
  )
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  )
}
