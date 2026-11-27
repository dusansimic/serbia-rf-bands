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

/** `?ham=1` / `?ham=0` override the persisted default; absent = default. */
export function parseHamParam(value: string | null, prefDefault: boolean): boolean {
  return value === "1" ? true : value === "0" ? false : prefDefault
}

/** Param value for a wanted ham state: omitted when it equals the default. */
export function hamParamFor(want: boolean, prefDefault: boolean): string | null {
  return want === prefDefault ? null : want ? "1" : "0"
}

/** URL-backed view state shared by strip, decade view, header and sheets. */
export function useViewParams() {
  const [sp, setSp] = useSearchParams()
  const prefScale = usePrefs((s) => s.scaleMode)
  const prefHam = usePrefs((s) => s.hamOnly)
  /** Filter changes push a history entry (back restores the previous filters); `replace` for transient state. */
  const update = useCallback(
    (patch: Record<string, string | null>, opts: { replace?: boolean } = {}) => {
      setSp((prev) => patchParams(prev, patch), {
        replace: opts.replace ?? false,
        preventScrollReset: true,
      })
    },
    [setSp],
  )
  return {
    search: sp.toString() ? `?${sp.toString()}` : "",
    svc: parseSvcParam(sp.get("svc")),
    primary: sp.get("primary") === "1",
    ham: parseHamParam(sp.get("ham"), prefHam),
    prefHam,
    scale: parseScaleParam(sp.get("scale")) ?? prefScale,
    f: parseFParam(sp.get("f")),
    fn: sp.get("fn"),
    update,
  }
}
