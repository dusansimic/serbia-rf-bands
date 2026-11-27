/** Static data contract version; the manifest's dataVersion must match (asserted in dev). */
export const DATA_VERSION = "1"
export const DATA_BASE = `/data/v${DATA_VERSION}/`

const cache = new Map<string, Promise<unknown>>()

/** Fetches `<DATA_BASE><path>` once per session; concurrent and later callers share the promise. */
export function getJson<T>(path: string): Promise<T> {
  const hit = cache.get(path)
  if (hit) return hit as Promise<T>
  const p = fetch(DATA_BASE + path).then((res) => {
    if (!res.ok) throw new Error(`Failed to load ${path}: ${res.status} ${res.statusText}`)
    return res.json() as Promise<T>
  })
  // Do not cache failures, so a retry can succeed.
  p.catch(() => {
    if (cache.get(path) === p) cache.delete(path)
  })
  cache.set(path, p)
  return p
}

/** Fire-and-forget warm-up (hover/focus of decade tiles and band cards). */
export function prefetch(path: string): void {
  getJson(path).catch(() => {})
}

/** Test helper. */
export function clearCache(): void {
  cache.clear()
}
