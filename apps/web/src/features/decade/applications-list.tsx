import { Badge } from "@/components/ui/badge"
import { pickText } from "@/data/text"
import type { Application } from "@/data/types.gen"
import { serviceName } from "@/features/shared/groups"
import { useRootData } from "@/features/shared/use-root-data"
import { useT } from "@/i18n"
import { usePrefs } from "@/store/prefs"

export function LicensingBadge({ code }: { code: string }) {
  const { manifest } = useRootData()
  const lang = usePrefs((s) => s.language)
  const title = pickText(manifest.licensing[code], lang)
  return (
    <Badge variant="outline" title={title} aria-label={title ? `${code}: ${title}` : code}>
      {code}
    </Badge>
  )
}

/** application, condition, regulation, standards, licensing, transferable. */
export function ApplicationsList({ applications }: { applications: Application[] }) {
  const t = useT()
  const { manifest } = useRootData()
  const lang = usePrefs((s) => s.language)
  if (applications.length === 0) {
    return <p className="text-muted-foreground text-sm">{t.decade.app.none}</p>
  }
  return (
    <ul className="space-y-2">
      {applications.map((app, i) => (
        <li key={i} className="bg-muted/30 space-y-1 rounded-md border px-3 py-2 text-sm">
          <div className="font-medium">{pickText(app.application, lang)}</div>
          {app.services && app.services.length > 0 && (
            <Row label={t.decade.app.services}>
              {app.services.map((s) => serviceName(manifest, s, lang)).join(", ")}
            </Row>
          )}
          {app.condition && (
            <Row label={t.decade.app.condition}>{pickText(app.condition, lang)}</Row>
          )}
          {app.regulation && app.regulation.length > 0 && (
            <Row label={t.decade.app.regulation}>{app.regulation.join(", ")}</Row>
          )}
          {app.standards && app.standards.length > 0 && (
            <Row label={t.decade.app.standards}>{app.standards.join(", ")}</Row>
          )}
          {((app.licensing && app.licensing.length > 0) || app.transferable) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {app.licensing?.map((l) => (
                <LicensingBadge key={l} code={l} />
              ))}
              {app.transferable && <Badge variant="secondary">{t.decade.app.transferable}</Badge>}
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="text-muted-foreground flex gap-2 text-xs">
      <span className="w-20 shrink-0">{label}</span>
      <span className="text-foreground min-w-0 break-words">{children}</span>
    </div>
  )
}
