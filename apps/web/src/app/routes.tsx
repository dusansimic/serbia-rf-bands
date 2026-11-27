import { createBrowserRouter, type RouteObject } from "react-router"
import { aboutLoader, bandLoader, decadeLoader, rangeLoader, rootLoader } from "@/data/loaders"
import { RootLayout } from "./root-layout"
import { RouteError } from "./route-error"
import { AboutPage, BandPage, DecadePage, HomePage, RangePage } from "./placeholders"

export const routes: RouteObject[] = [
  {
    path: "/",
    id: "root",
    loader: rootLoader,
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <HomePage /> },
          { path: "d/:decade", loader: decadeLoader, element: <DecadePage /> },
          { path: "d/:decade/r/:rangeId", loader: rangeLoader, element: <RangePage /> },
          { path: "band/:bandId", loader: bandLoader, element: <BandPage /> },
          { path: "about", loader: aboutLoader, element: <AboutPage /> },
          { path: "*", element: <RouteError notFound /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
