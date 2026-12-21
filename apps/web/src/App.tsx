import { lazy, Suspense } from "react";
import { createBrowserRouter, RouterProvider } from "react-router";
import { Layout } from "./components/Layout";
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
            { index: true, element: <Home /> },
            { path: "guide", element: <GuideIndex /> },
            { path: "guide/:pageId", element: <GuidePageView /> },
            {
              path: "cube",
              element: (
                <Suspense fallback={null}>
                  <VirtualCube />
                </Suspense>
              ),
            },
            {
              path: "scan",
              element: (
                <Suspense fallback={null}>
                  <Scan />
                </Suspense>
              ),
            },
            {
              path: "scan/type",
              element: (
                <Suspense fallback={null}>
                  <NetEditor />
                </Suspense>
              ),
            },
            {
              path: "scan-lab",
              element: (
                <Suspense fallback={null}>
                  <ScanLab />
                </Suspense>
              ),
            },
            {
              path: "solve",
              element: (
                <Suspense fallback={null}>
                  <Solve />
                </Suspense>
              ),
            },
            {
              path: "patterns",
              element: (
                <Suspense fallback={null}>
                  <Patterns />
                </Suspense>
              ),
            },
            {
              path: "timer",
              element: (
                <Suspense fallback={null}>
                  <Timer />
                </Suspense>
              ),
            },
            {
              path: "learn",
              element: (
                <Suspense fallback={null}>
                  <Learn />
                </Suspense>
              ),
            },
            {
              path: "learn/drills",
              element: (
                <Suspense fallback={null}>
                  <Drills />
                </Suspense>
              ),
            },
            {
              path: "learn/algs",
              element: (
                <Suspense fallback={null}>
                  <Algorithms />
                </Suspense>
              ),
            },
            {
              path: "learn/algs/:caseId",
              element: (
                <Suspense fallback={null}>
                  <AlgCase />
                </Suspense>
              ),
            },
            {
              path: "learn/quiz",
              element: (
                <Suspense fallback={null}>
                  <Quiz />
                </Suspense>
              ),
            },
            {
              path: "learn/trainers",
              element: (
                <Suspense fallback={null}>
                  <Trainers />
                </Suspense>
              ),
            },
            {
              path: "learn/:course/:lesson",
              element: (
                <Suspense fallback={null}>
                  <LessonPage />
                </Suspense>
              ),
            },
            {
              path: "practice",
              element: (
                <Suspense fallback={null}>
                  <Practice />
                </Suspense>
              ),
            },
            {
              path: "colors",
              element: (
                <Suspense fallback={null}>
                  <Colors />
                </Suspense>
              ),
            },
            {
              path: "benchmark",
              element: (
                <Suspense fallback={null}>
                  <Benchmark />
                </Suspense>
              ),
            },
            { path: "diagnostics", element: <Diagnostics /> },
            { path: "*", element: <NotFound /> },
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
