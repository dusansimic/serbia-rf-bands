import { createBrowserRouter, type RouteObject, type ShouldRevalidateFunction } from "react-router"
import { aboutLoader, bandLoader, decadeLoader, rangeLoader, rootLoader } from "@/data/loaders"
import { AboutPage } from "@/features/about/about-page"
import { BandPage } from "@/features/band/band-page"
import { DecadePage } from "@/features/decade/decade-page"
import { RangeSheet } from "@/features/decade/range-sheet"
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
            element: <DecadePage />,
            children: [
              {
                path: "r/:rangeId",
                loader: rangeLoader,
                shouldRevalidate: revalidateOnPathChange,
                element: <RangeSheet />,
              },
            ],
          },
          { path: "band/:bandId", loader: bandLoader, element: <BandPage /> },
          { path: "about", loader: aboutLoader, element: <AboutPage /> },
          { path: "*", element: <RouteError notFound /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
