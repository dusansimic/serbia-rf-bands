import { Link } from "react-router"
import { Badge } from "@/components/ui/badge"
import { formatRangeHz } from "@/data/freq"
import { findDecade } from "@/data/selectors"
import { pickText } from "@/data/text"
import type { HamBand, Manifest, Rights } from "@/data/types.gen"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"

export function Breadcrumb({ band, manifest }: { band: HamBand; manifest: Manifest }) {
  const t = useT()
  const lang = usePrefs((s) => s.language)
  const decade = findDecade(manifest.decades, band.lowHz)
  return (
    <nav aria-label={t.bandView.breadcrumb} className="text-muted-foreground text-sm">
      <ol className="flex flex-wrap items-center gap-x-1.5">
        <li>
          <Link
            to="/"
            className="hover:text-foreground inline-flex min-h-8 items-center underline-offset-4 hover:underline"
          >
            {t.nav.spectrum}
          </Link>
        </li>
        {decade && (
          <>
            <li aria-hidden="true">›</li>
            <li>
              <Link
                to={`/d/${decade.id}`}
                className="hover:text-foreground inline-flex min-h-8 items-center underline-offset-4 hover:underline"
              >
                {pickText(decade.name, lang) || decade.id.toUpperCase()}
              </Link>
            </li>
          </>
        )}
        <li aria-hidden="true">›</li>
        <li aria-current="page" className="text-foreground">
          {pickText(band.name, lang)}
        </li>
      </ol>
    </nav>
  )
}

function RightsBlock({ rights, classes }: { rights: Rights; classes: HamBand["classes"] }) {
  const t = useT()
  const lang = usePrefs((s) => s.language)
  const rows = classes.filter((c) => rights.classes[c])
  const notes = (rights.notes ?? []).map((n) => pickText(n, lang)).filter(Boolean)
  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={rights.status === "primary" ? "default" : "outline"}>
          {rights.status === "primary" ? t.bandView.primary : t.bandView.secondary}
        </Badge>
        <span className="text-sm tabular-nums">{formatRangeHz(rights.lowHz, rights.highHz)}</span>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-muted-foreground text-left text-xs">
            <th className="py-1 pr-3 font-medium">{t.bandView.classCol}</th>
            <th className="py-1 pr-3 font-medium">{t.bandView.maxPower}</th>
            <th className="py-1 font-medium">{t.bandView.reference}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => {
            const r = rights.classes[c]!
            return (
              <tr key={c} className="border-t">
                <th scope="row" className="py-1.5 pr-3 text-left font-medium">
                  {c}
                </th>
                <td className="py-1.5 pr-3 tabular-nums">{r.maxPowerW} W</td>
                <td className="py-1.5">{r.powerRef}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {notes.length > 0 && (
        <ul className="text-muted-foreground list-disc space-y-0.5 pl-5 text-xs">
          {notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function BandHeader({ band }: { band: HamBand }) {
  const t = useT()
  const lang = usePrefs((s) => s.language)
  return (
    <header className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-2xl font-semibold">{pickText(band.name, lang)}</h1>
        <span className="text-muted-foreground tabular-nums">
          {formatRangeHz(band.lowHz, band.highHz)}
        </span>
      </div>
      <div className="flex flex-wrap gap-2" aria-label={t.bandView.range}>
        {band.rights.map((r, i) => (
          <Badge key={i} variant={r.status === "primary" ? "default" : "outline"}>
            {r.status === "primary" ? t.bandView.primary : t.bandView.secondary} ·{" "}
            {formatRangeHz(r.lowHz, r.highHz)}
          </Badge>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {band.rights.map((r, i) => (
          <RightsBlock key={i} rights={r} classes={band.classes} />
        ))}
      </div>
    </header>
  )
}
