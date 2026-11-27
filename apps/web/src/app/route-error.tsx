import { Link, isRouteErrorResponse, useRouteError } from "react-router"
import { Button } from "@/components/ui/button"
import { useT } from "@/i18n"

export function RouteError({ notFound = false }: { notFound?: boolean }) {
  const t = useT()
  const error = useRouteError()
  const is404 = notFound || (isRouteErrorResponse(error) && error.status === 404)
  const message = is404
    ? t.error.notFound
    : error instanceof Error
      ? error.message
      : isRouteErrorResponse(error)
        ? `${error.status} ${error.statusText}`
        : undefined

  return (
    <div role="alert" className="space-y-4 py-8">
      <h1 className="text-2xl font-semibold">{is404 ? t.error.notFound : t.error.title}</h1>
      {is404 && <p className="text-muted-foreground">{t.error.notFoundText}</p>}
      {message && !is404 && <p className="text-muted-foreground">{message}</p>}
      <div className="flex gap-2">
        {!is404 && (
          <Button variant="outline" onClick={() => window.location.reload()}>
            {t.error.retry}
          </Button>
        )}
        <Button asChild>
          <Link to="/">{t.error.home}</Link>
        </Button>
      </div>
    </div>
  )
}
