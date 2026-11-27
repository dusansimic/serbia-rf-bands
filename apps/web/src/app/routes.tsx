import { createBrowserRouter, type RouteObject, type ShouldRevalidateFunction } from "react-router"
import { aboutLoader, bandLoader, decadeLoader, rangeLoader, rootLoader } from "@/data/loaders"
import { HomePage } from "@/features/home/home-page"
import { RootFallback, RootLayout } from "./root-layout"
import { RouteError } from "./route-error"

/** Data is static and cached; view state lives in search params and must not trigger loaders. */
const revalidateOnPathChange: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}) => (currentUrl.pathname !== nextUrl.pathname ? defaultShouldRevalidate : false)

export const routes: RouteObject[] = [
  {
    path: "/",
    id: "root",
    loader: rootLoader,
    shouldRevalidate: revalidateOnPathChange,
    element: <RootLayout />,
    HydrateFallback: RootFallback,
    errorElement: <RouteError />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <HomePage /> },
          {
            path: "d/:decade",
            loader: decadeLoader,
            shouldRevalidate: revalidateOnPathChange,
            lazy: async () => ({
              Component: (await import("@/features/decade/decade-page")).DecadePage,
            }),
            children: [
              {
                path: "r/:rangeId",
                loader: rangeLoader,
                shouldRevalidate: revalidateOnPathChange,
                lazy: async () => ({
                  Component: (await import("@/features/decade/range-sheet")).RangeSheet,
                }),
              },
            ],
          },
          {
            path: "band/:bandId",
            loader: bandLoader,
            lazy: async () => ({
              Component: (await import("@/features/band/band-page")).BandPage,
            }),
          },
          {
            path: "about",
            loader: aboutLoader,
            lazy: async () => ({
              Component: (await import("@/features/about/about-page")).AboutPage,
            }),
          },
          { path: "*", element: <RouteError notFound /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
