import { lazy, Suspense, type ReactElement } from "react";
import { createBrowserRouter, RouterProvider } from "react-router";
import { Layout } from "./components/Layout";
import { PageStart } from "./components/PageStart";
import { Broken } from "./routes/Broken";
import { Diagnostics } from "./routes/Diagnostics";
import { GuideIndex } from "./routes/GuideIndex";
import { GuidePageView } from "./routes/GuidePageView";
import { Home } from "./routes/Home";
import { NotFound } from "./routes/NotFound";

// three.js is big, so the cube page loads only when someone opens it.
const VirtualCube = lazy(() =>
  import("./routes/VirtualCube").then((m) => ({ default: m.VirtualCube })),
);

// The scan pages load only when opened.
const Scan = lazy(() => import("./routes/Scan").then((m) => ({ default: m.Scan })));
const NetEditor = lazy(() => import("./routes/NetEditor").then((m) => ({ default: m.NetEditor })));
const ScanLab = lazy(() => import("./routes/ScanLab").then((m) => ({ default: m.ScanLab })));

// Solving pages load only when opened (they bring the solver and the 3D cube).
const Solve = lazy(() => import("./routes/Solve").then((m) => ({ default: m.Solve })));
const Patterns = lazy(() => import("./routes/Patterns").then((m) => ({ default: m.Patterns })));
const Timer = lazy(() => import("./routes/Timer").then((m) => ({ default: m.Timer })));
const Practice = lazy(() => import("./routes/Practice").then((m) => ({ default: m.Practice })));
const Learn = lazy(() => import("./routes/Learn").then((m) => ({ default: m.Learn })));
const LessonPage = lazy(() => import("./routes/Lesson").then((m) => ({ default: m.LessonPage })));
const Algorithms = lazy(() =>
  import("./routes/Algorithms").then((m) => ({ default: m.Algorithms })),
);
const AlgCase = lazy(() => import("./routes/AlgCase").then((m) => ({ default: m.AlgCase })));
const Trainers = lazy(() => import("./routes/Trainers").then((m) => ({ default: m.Trainers })));
const Quiz = lazy(() => import("./routes/Quiz").then((m) => ({ default: m.Quiz })));
const Drills = lazy(() => import("./routes/Drills").then((m) => ({ default: m.Drills })));
const Colors = lazy(() => import("./routes/Colors").then((m) => ({ default: m.Colors })));
const Benchmark = lazy(() => import("./routes/Benchmark").then((m) => ({ default: m.Benchmark })));

// BASE_URL is "/" normally, or "/cube/" when hosted inside a folder.
const basename = import.meta.env.BASE_URL.replace(/\/$/, "") || "/";

/** A page that may still be loading, and what happens when it opens. */
const page = (content: ReactElement) => (
  <Suspense fallback={null}>
    {content}
    <PageStart />
  </Suspense>
);

const router = createBrowserRouter(
  [
    {
      element: <Layout />,
      errorElement: <Broken />,
      children: [
        {
          // A page that crashes keeps the menu around it.
          errorElement: <Broken />,
          children: [
            { index: true, element: page(<Home />) },
            { path: "guide", element: page(<GuideIndex />) },
            { path: "guide/:pageId", element: page(<GuidePageView />) },
            {
              path: "cube",
              element: page(<VirtualCube />),
            },
            {
              path: "scan",
              element: page(<Scan />),
            },
            {
              path: "scan/type",
              element: page(<NetEditor />),
            },
            {
              path: "scan-lab",
              element: page(<ScanLab />),
            },
            {
              path: "solve",
              element: page(<Solve />),
            },
            {
              path: "patterns",
              element: page(<Patterns />),
            },
            {
              path: "timer",
              element: page(<Timer />),
            },
            {
              path: "learn",
              element: page(<Learn />),
            },
            {
              path: "learn/drills",
              element: page(<Drills />),
            },
            {
              path: "learn/algs",
              element: page(<Algorithms />),
            },
            {
              path: "learn/algs/:caseId",
              element: page(<AlgCase />),
            },
            {
              path: "learn/quiz",
              element: page(<Quiz />),
            },
            {
              path: "learn/trainers",
              element: page(<Trainers />),
            },
            {
              path: "learn/:course/:lesson",
              element: page(<LessonPage />),
            },
            {
              path: "practice",
              element: page(<Practice />),
            },
            {
              path: "colors",
              element: page(<Colors />),
            },
            {
              path: "benchmark",
              element: page(<Benchmark />),
            },
            { path: "diagnostics", element: page(<Diagnostics />) },
            { path: "*", element: page(<NotFound />) },
          ],
        },
      ],
    },
  ],
  { basename },
);

export function App() {
  return <RouterProvider router={router} />;
}
