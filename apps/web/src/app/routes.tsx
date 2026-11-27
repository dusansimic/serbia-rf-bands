import { createBrowserRouter, type RouteObject } from "react-router"
import { RootLayout } from "./root-layout"
import { RouteError } from "./route-error"
import { AboutPage, BandPage, DecadePage, HomePage, RangePage } from "./placeholders"

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <HomePage /> },
          { path: "d/:decade", element: <DecadePage /> },
          { path: "d/:decade/r/:rangeId", element: <RangePage /> },
          { path: "band/:bandId", element: <BandPage /> },
          { path: "about", element: <AboutPage /> },
          { path: "*", element: <RouteError notFound /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
