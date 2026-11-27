import { useRouteLoaderData } from "react-router"
import type { RootData } from "@/data/loaders"

/** Root loader data (manifest, overview, ham bands); available on every route. */
export function useRootData(): RootData {
  return useRouteLoaderData("root") as RootData
}
