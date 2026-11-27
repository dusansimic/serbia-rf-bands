import { useCallback, useState } from "react"

/** Callback ref + current content width (px), updated by ResizeObserver. */
export function useElementWidth<T extends HTMLElement>(
  initial = 0,
): [(el: T | null) => void, number] {
  const [width, setWidth] = useState(initial)
  const [observer] = useState(() =>
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver((entries) => {
          const w = entries[entries.length - 1]?.contentRect.width
          if (w !== undefined) setWidth(Math.round(w))
        }),
  )
  const ref = useCallback(
    (el: T | null) => {
      observer?.disconnect()
      if (el) observer?.observe(el)
    },
    [observer],
  )
  return [ref, width]
}
