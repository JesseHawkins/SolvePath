# Architecture

SolvePath is a static web app. The browser does all the work. A small optional server stack (Caddy and PocketBase) is scaffolded for accounts, which arrive in M9.

The long version, with every decision and its reason, is [`PLAN.md`](PLAN.md). This page is the map.

## The shape

```mermaid
flowchart TB
  subgraph Browser["Browser, main thread"]
    UI["apps/web<br/>React, routes, Zustand stores"]
    R3F["3D cube<br/>three.js via react-three-fiber"]
    CAM["Camera<br/>getUserMedia, frame pump"]
    DB[("IndexedDB, via Dexie: solves, progress<br/>localStorage: settings, cubes")]
  end

  subgraph Workers["Web Workers, never block the UI"]
    VW["Vision worker<br/>packages/vision"]
    SW["Solver worker<br/>packages/solvers"]
  end

  subgraph Pure["Pure TypeScript packages, no DOM"]
    CORE["cube-core<br/>state, moves, notation"]
    ALGS["algs<br/>verified algorithm data"]
    LEARN["learning<br/>courses, drills, Coach"]
    TIMER["timer<br/>state machine, stats"]
    SRC["sources<br/>where a cube state comes from"]
  end

  CAM -- "frames, transferred" --> VW
  VW -- "what it saw, how sure" --> UI
  UI -- "solve this cube" --> SW
  SW -- "a plan: stages and moves" --> UI
  UI --> R3F
  UI <--> DB
  CORE --- VW & SW & R3F & SRC & LEARN & ALGS
  ALGS --- SW & LEARN
  LEARN -- "drills and case cubes" --> SW
  UI --- LEARN & TIMER & SRC
```

Packages depend downward only. `cube-core` uses only cubing.js, to read move notation. Nothing in `packages/` may touch the DOM, and lint enforces that.

| Package     | Job                                                                           | Depends on                     |
| ----------- | ----------------------------------------------------------------------------- | ------------------------------ |
| `cube-core` | The cube model, moves from 3D geometry, notation, orientation frames          | cubing.js, for notation        |
| `algs`      | Algorithm and pattern data (JSON), each with a source URL, and its checks     | `cube-core`                    |
| `solvers`   | Beginner, 2-Look CFOP, Full CFOP, Roux, ZZ, Shortest; rescan; mosaics         | `cube-core`, `algs`            |
| `vision`    | Camera frames to a cube state, with honest doubt. A synthetic camera for test | `cube-core`                    |
| `learning`  | Courses, drills, case cubes, spaced repetition, the Coach                     | `cube-core`, `algs`, `solvers` |
| `timer`     | The timer state machine and the WCA and csTimer averages                      | nothing                        |
| `sources`   | One interface for a cube state: camera, manual, virtual, smart cube (stub)    | `cube-core`                    |

## The decisions that shaped it

| Decision                                                       | Why                                                                                                                                                                                  |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Moves are computed from 3D geometry, never typed as tables** | A typed table can hold a silent typo. Geometry cannot. A property test also checks the model against cubing.js.                                                                      |
| **Every cube state comes from solved by legal moves**          | Every state is reachable and solvable by construction. Nobody edits stickers.                                                                                                        |
| **Vision reads the most likely real cube, piece by piece**     | Reading stickers and then repairing them was fragile. Matching whole corners and edges gives each color exactly 9 stickers for free, and fills in hidden ones from the cube's rules. |
| **Vision says "not sure" out loud**                            | A wrong cube is worse than a retake. The Scan page asks for a better light or another angle instead of guessing.                                                                     |
| **Heavy work runs in Web Workers (Comlink)**                   | Solver tables and vision never block a swipe. The performance floor is an iPhone 14 Pro.                                                                                             |
| **Internal packages have no build step**                       | `exports` points at `src/index.ts`. Vite, Vitest and `tsc` all follow it. Nothing to rebuild.                                                                                        |
| **Colors only from theme tokens**                              | Tailwind's default palette is off. A test checks WCAG AA contrast for every theme, including a generated Custom theme, on 2,000 random colors.                                       |
| **Camera video is never stored or uploaded**                   | Each frame is read once inside the device. In the Docker deploy, the Caddy `Permissions-Policy` and a strict CSP back this up (`connect-src 'self'`).                                |
| **Off-the-shelf where a good library exists**                  | cubing.js for scrambles and a reference solver, three.js, Dexie, Comlink, React Router. Custom code only for vision and the teaching solvers.                                        |

## Where the checks live

```mermaid
flowchart LR
  A["Change"] --> B["lint, format, types"]
  B --> C["900+ unit and property tests"]
  C --> D["guide anchors, licenses"]
  D --> E["production build"]
  E --> F["Playwright: 3 projects,<br/>2 base paths, axe in every theme"]
  E --> G["Docker Compose stack<br/>+ Playwright through Caddy"]
  A --> H["CodeQL, gitleaks"]
```

Details of each gate are in the [README](../README.md#quality-gates).

## Deploy

```mermaid
flowchart LR
  U["Browser"] -- "HTTPS" --> FP["Your front proxy"] -- "HTTP, 127.0.0.1" --> C["Caddy<br/>static site, security headers"]
  C -- "/api/*" --> P["PocketBase<br/>(M9, accounts)"]
```

Local-only mode needs nothing but the static files in `apps/web/dist`. See [`deploy/README.md`](../deploy/README.md).
