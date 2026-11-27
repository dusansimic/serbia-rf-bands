import { useCallback } from "react"
import { useSearchParams } from "react-router"
import { parseFParam } from "@/data/selectors"
import { usePrefs, type ScaleMode } from "@/store/prefs"
import { isGroupId, type GroupId } from "./groups"

/** `?svc=amateur,fixed` -> set of valid group ids (unknown values dropped). */
export function parseSvcParam(value: string | null): Set<GroupId> {
  const out = new Set<GroupId>()
  for (const part of (value ?? "").split(",")) {
    const v = part.trim()
    if (isGroupId(v)) out.add(v)
  }
  return out
}

export function serializeSvc(svc: ReadonlySet<GroupId>): string | null {
  return svc.size === 0 ? null : [...svc].join(",")
}

export function parseScaleParam(value: string | null): ScaleMode | undefined {
  return value === "equal" || value === "linear" ? value : undefined
}

/** Applies a patch to search params; null/empty removes the key. Pure. */
export function patchParams(
  current: URLSearchParams,
  patch: Record<string, string | null>,
): URLSearchParams {
  const next = new URLSearchParams(current)
  for (const [k, v] of Object.entries(patch)) {
    if (v === null || v === "") next.delete(k)
    else next.set(k, v)
  }
  return next
}

/** URL-backed view state shared by strip, decade view, header and sheets. */
export function useViewParams() {
  const [sp, setSp] = useSearchParams()
  const prefScale = usePrefs((s) => s.scaleMode)
  const update = useCallback(
    (patch: Record<string, string | null>) => {
      setSp((prev) => patchParams(prev, patch), { replace: true, preventScrollReset: true })
    },
    [setSp],
  )
  return {
    search: sp.toString() ? `?${sp.toString()}` : "",
    svc: parseSvcParam(sp.get("svc")),
    primary: sp.get("primary") === "1",
    ham: sp.get("ham") === "1",
    scale: parseScaleParam(sp.get("scale")) ?? prefScale,
    f: parseFParam(sp.get("f")),
    fn: sp.get("fn"),
    update,
  }
}
