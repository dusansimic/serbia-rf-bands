import { useCallback, useSyncExternalStore } from "react"

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      const m = window.matchMedia(query)
      m.addEventListener("change", cb)
      return () => m.removeEventListener("change", cb)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** Below Tailwind `md` (768 px): drawers and card lists instead of sheets and tables. */
export const useIsMobile = () => useMediaQuery("(max-width: 767px)")
/** Below Tailwind `sm` (640 px): overview strip collapses to decade tiles. */
export const useIsNarrow = () => useMediaQuery("(max-width: 639px)")
