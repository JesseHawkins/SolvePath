# CLAUDE.md

Working notes for anyone (human or AI) building SolvePath. Keep this file current.

## Current milestone

**M8.5 (Polish): built (2026-11-21), waiting for the owner's try-out.** The new look (blue-black, sky cyan, frosted cards, Space Grotesk and Inter), a side rail and wide pages on a computer, six themes including Custom, ten wallpapers, 91 patterns, and pictures made of 2 or 4 cubes. See `docs/milestones/M08.5.md` for the try-list. M5 to M8 are also waiting for try-outs. Next: M9 (accounts). It changes the auth and privacy model, so **ask the owner before starting it** (ground rule 5).

Milestone plan: `docs/PLAN.md` Section 12. **Queued owner requests: `docs/PLAN.md` 12.3. Check it at the start of every build.** Changelogs: `docs/milestones/`. Lessons: `docs/LESSONS.md`.

**Public repo files:** `README.md`, `docs/ai-workflow.md`, `docs/architecture.md`, `SECURITY.md`, `CHANGELOG.md` are the front door. Update `CHANGELOG.md` and the README status at each milestone. From M8.5 on, changes go through pull requests (CI must be green).

## Ground rules (from SOLVEPATH_SPEC.md Section 0)

1. One milestone at a time. Each ends with passing tests, a working build, `docs/milestones/MXX.md`, an updated `docs/LESSONS.md`, an updated "Current milestone" above, and one git commit. Then stop for the owner.
2. **Never invent cube algorithms.** Every named algorithm, pattern, and practice position must be machine-verified (PLAN.md Section 7).
3. **Every cube state comes from solved via legal moves.** Never build a state by editing stickers.
4. Free and open source only. No paid services, API keys, ads, analytics, or trackers. Fonts and assets self-hosted. `npm run check:licenses` enforces the license list; ask the owner before adding anything outside it.
5. Ask before collecting any new personal data or changing the auth or privacy model.
6. UI copy and docs: plain, friendly, readable by a 10-year-old. **Never use em dashes.**
7. Never put "Rubik's" in the app name, logo, domain, or branding. The name and domain live only in `config/brand.ts`.
8. Prefer mature, well-documented libraries over custom code (owner preference). Verify version, license, and maintenance before adding; pin exact versions.
9. Don't put family names, emails, or the owner's hostnames in committed files. Deploy hostnames go in `deploy/.env` (git-ignored).

## Commands

| Task                                        | Command                                                              |
| ------------------------------------------- | -------------------------------------------------------------------- |
| Install (exact lockfile versions)           | `npm ci` or `make install`                                           |
| Dev server (localhost)                      | `npm run dev`                                                        |
| Dev server over HTTPS for phones on the LAN | `make dev` (uses mkcert certs if present, else self-signed)          |
| Unit tests                                  | `npm test` (Vitest, all workspaces)                                  |
| Unit test coverage                          | `npm run test:coverage` (slow, about 4 minutes; writes `coverage/`)  |
| README screenshots                          | `npm run build && npm run preview`, then `node tools/screenshots.ts` |
| Browser tests                               | `npm run test:e2e` (Playwright, builds and previews first)           |
| Browser tests under a folder path           | `BASE_PATH=/cube/ npm run test:e2e`                                  |
| Browser tests against a running deploy      | `E2E_BASE_URL=http://127.0.0.1:8088/ npx playwright test`            |
| Lint / format                               | `npm run lint`, `npm run format:check`, `npm run format`             |
| Type check                                  | `npm run typecheck`                                                  |
| Guide anchor check                          | `npm run check:guide`                                                |
| License check                               | `npm run check:licenses`                                             |
| The quick checks (CI also runs more)        | `npm run ci`                                                         |
| Build static site                           | `npm run build` → `apps/web/dist`                                    |
| Vision accuracy report                      | `npm run vision:report` (writes `docs/vision-accuracy.md`)           |
| Remake the multi-cube picture moves         | `npm run mosaics:make` (writes `packages/algs/data/mosaics.json`)    |
| Record a real test clip (dev only, HTTPS)   | `npm run fixtures:record`                                            |
| Add a recorded clip                         | `npm run fixtures:add -- <clip> <facts.json>`                        |
| Full-mode stack                             | `make up` / `make down` / `make logs` (needs `deploy/.env`)          |

## Layout

```
config/brand.ts        App name, tagline, domain, source URL. The only place they live.
apps/web/              React app (Vite). build/ holds Vite plugins (Guide compiler).
apps/web/e2e/          Playwright tests. Paths have no leading slash (base-path safe).
packages/*             Pure TypeScript logic packages. No DOM (lint enforces it).
packages/algs/data/    Algorithm and pattern data (JSON), each entry with its source URL.
docs/guide/            User-facing Guide (Markdown). Headings end in {#anchor.id}.
docs/                  PLAN.md, LESSONS.md, UPGRADES.md, DEVELOPMENT.md, milestones/
server/                PocketBase image, migrations, hooks.
deploy/                Compose, Caddyfile, web image, admin page, .env.example.
tools/                 Node scripts (run directly with Node's TypeScript support).
```

## Conventions

- **TypeScript strict** with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`. TypeScript 6.0.3 (typescript-eslint doesn't support TS 7 yet).
- **Internal packages have no build step.** Their `package.json` `exports` point at `src/index.ts`; Vite and Vitest compile them.
- **Phone layouts:** on a one-column screen the cube or camera sticks to the top (`STICKY_STAGE`) and the main buttons stick to the bottom (`STICKY_ACTIONS`, last in their column), from `apps/web/src/components/phoneLayout.ts`. One-column grids use `grid-cols-[minmax(0,1fr)]`. `e2e/phone.spec.ts` checks it at 393 by 660.
- **Colors only from theme tokens** (`apps/web/src/theme/tokens.ts`). Tailwind's default palette is turned off, so `bg-red-500` doesn't exist. Use `bg-surface`, `text-muted`, `bg-accent`, and so on. `tokens.test.ts` checks WCAG AA contrast for every theme.
- **Appearance (`apps/web/src/theme/appearance.ts`):** the theme, custom color, wallpaper, and Random seed, saved on this device (zustand, "solvepath.appearance"). A custom color becomes a whole theme in `custom.ts` (`deriveTheme`), always readable (a property test tries 2,000 colors). Wallpapers are SVG drawn in code (`wallpapers.ts`), in the theme's `ink`. The Colors page (`/colors`) is where people pick them.
- **Shared styles (`apps/web/src/styles.css`):** use `sp-card` for cards, `sp-btn` and `sp-btn-primary` for buttons, `sp-field` for inputs and selects, `sp-title` for every page's h1, `sp-eyebrow` for small labels, and `sp-picked` for a chosen card. Don't write new per-page button or card strings. Toggles use `border-line` (off) and `border-accent-line bg-accent` (on).
- **Shared pieces (`apps/web/src/components/`):** use `Dialog` for a window over the page, `RadioGroup` and `Radio` for pick-one choices, and `tellIfFails(...)` for work nobody waits for (never a bare `void`). Ask the solver with `askSolver` (it fails if the worker breaks). Wrap every route in `page(...)` in `App.tsx`: it sets the tab's title and moves the focus.
- **Wide screens:** the side rail shows at `lg` (1024 px), and three-column pages (Solve, Timer, Lesson) at `xl`. A page that needs its panels in two side columns on a computer but one ordered column on a phone uses plain wrapper divs with `xl:contents` / `max-md:contents` (never on an element with a role). The phone rules (`STICKY_STAGE`, `STICKY_ACTIONS` last) still apply.
- **All UI text in `apps/web/src/i18n/en.ts`**, used through `useTranslation()`. Keys are type-checked.
- **Every feature and setting has a Guide entry.** Add its id to `apps/web/src/guide/registry.ts`, add a heading ending in `{#that.id}` under `docs/guide/`, and link titles with `<GuideLink anchor="that.id">`. `npm run check:guide` fails on any mismatch or broken link.
- **Cube model rules (`packages/cube-core`):** a state is 54 sticker numbers in Kociemba facelet order. `compose(a, b)` means "do a, then b". Moves are computed from 3D geometry (`geometry.ts`, `moves.ts`), never typed in as tables. The user's frame: x right, y up, z toward the user, so F faces the user and the camera sees B. Camera-to-cube left/right only goes through `cameraGridToBackFace` in `pov.ts`.
- **3D cube:** `apps/web/src/cube3d`. `CubeView.tsx` is the canvas and its input, `cubeModel.ts` the pieces and looks, `TurnArrows.tsx` and `LayerGlow.tsx` what shows a move, `CubeTools.tsx` the controls. One `CubeView` per store. The store's `state` is the truth; the view plays the store's `queue`. Swipe math is in `swipe.ts` and has unit tests. Marks (`marks.ts`) are keyed by sticker number (the sticker's own id, not its place), so they follow pieces; pass a step's marks with `autoMarks`. Looks are a cube setting; the UV look's sound (`sound.ts`) is opt-in, measured on the device only, never kept. Changes to three.js objects go in plain functions outside the component (the React lint forbids them inside). Cube drawing colors live in `CUBE_DRAWING` in `tokens.ts`.
- **Solve page cube:** saved as moves from solved (`solver/savedCube.ts`), never as stickers.
- **One three.js:** the root `package.json` `overrides` pins `three` and `@types/three`, because cubing.js asks for an older three. Check `npm ls three` after upgrades.
- **Algorithm data (`packages/algs`):** never add or change an algorithm without its source URL. `verify.test.ts` checks each one against the source's own setup and picture, a second source, and a count of every case (`cases.ts`). Patterns must match the source picture's net.
- **Solvers (`packages/solvers`):** start from the real cube in the user's frame and think about `asSeen(state)`, worked out again after every stage (`Tracker`). Every stage `kind` needs a title and purpose in `en.ts` (`stages.*`) and an entry in `apps/web/src/solver/labels.ts`. `methods.test.ts` runs 1,000 cubes per method; keep the average move limits there.
- **Rescan (`packages/solvers/src/rescan.ts`, `apps/web/src/solver/arrival.ts`):** compare up to how the cube is held; a mistake is up to `MISTAKE_DEPTH` turns. The Scan page and net editor hand a reading to Solve through `rescanInbox.ts` (session storage, an id per reading). Solve handles a reading once per id and clears it after showing it.
- **Sources (`packages/sources`):** where a cube state or moves come from (camera, manual, virtual, smart cube). Smart cubes are a stub behind `SMART_CUBE_ENABLED = false`.
- **Mosaics (`packages/algs/data/mosaics.json`, `packages/solvers/src/mosaic.ts`):** pictures made of 2 or 4 cubes (at most `MOSAIC_MAX_CUBES`). The pictures are our own designs in face letters; the moves come from `npm run mosaics:make` (a block search), never typed in, and `mosaics.test.ts` checks every cube with `faceShown`. Solve takes one cube as a goal with `?mosaic=heart&cube=2` (goal id `pattern:mosaic.heart.2`, found by `goalById`).
- **Practice positions (`packages/algs/data/practice.json`):** a case's position is its source's setup; mix-ups come from `easyScramble`. `practice.test.ts` checks each.
- **Big pages:** a page file holds the layout. Its logic lives in a hook in its feature folder (`solver/useSolvePlan.ts`, `timer/useTimerSession.ts`, `scan/useScan.ts`), and each large panel has its own file there.
- **Effects:** give `useEffect` a body in braces unless the arrow returns a clean-up on purpose (a returned value is called as the clean-up and crashes).
- **Timer (`packages/timer`, `apps/web/src/timer/`):** the timer is a pure state machine (`step(state, event, options)`, every event timed). Stats follow PLAN.md C7 (WCA ao5, csTimer's 5% trim above). Sessions and solves live in Dexie (`timer/data.ts`, database "solvepath") in the PLAN's record shapes; session names come from `SESSION_NAMES`. Imports are checked field by field and never bring in free text.
- **Learning (`packages/learning`, `apps/web/src/learn/`):** pure engine (courses, drills, case cubes, Leitner, quiz, Coach rules in `data/coach-rules.json`). Drill cubes come from a scramble plus the method's own moves; `drillSteps` gives a lesson's example (earlier whole-cube turns done first). Case pictures draw `caseOf(alg)` with `turnedOver` colors (yellow on top); never build them by undoing an algorithm and straightening. Records live in the shared Dexie database (`apps/web/src/data/db.ts`, version 2); add tables with a new version. "My algorithms" picks reach CFOP through `setPreferredAlgs` in the worker. Every Coach rule needs words in `en.ts` (`learn.coach.rules`) and a Guide entry `coach.<rule id>` (`coach.test.ts` checks both).
- **Roux and ZZ (`packages/solvers/src/roux.ts`, `zz.ts`, `blocks.ts`):** blocks use `BlockSearch` (piece tables plus IDA*). M turns move centers, so Roux never uses "as seen" after the hold: it works in `rouxView` (left and right centers fixed). Both prefer the hold that keeps finished steps done. CMLL lives in `packages/algs/data/cmll.json` with a second source (J Perm's 2x2 CLL); check it with `cmllKey` and `isCmllAlg`, which work on pieces where they really are. Drills and cases practiced on Solve use their own method (`practiceMethod`).
- **Workers:** anything slow (vision, solvers) runs in a Web Worker. cubing.js manages its own workers.
- **Lesson scenes** (`apps/web/src/cube3d/lesson.tsx`): a how-to picture is a `CubeView` with `lesson` set: its own camera, a cartoon hand and phone, a blurred room behind, and no Inspect button. A lesson's picture shows everything its words say. Lesson colors are `LESSON_DRAWING` in `tokens.ts`.
- **Scan page (`apps/web/src/routes/Scan.tsx`, `apps/web/src/scan/`):** which cube a scan is, and what to ask, is decided in `scan/decide.ts` (pure, tested). Scan Lab (`/scan-lab`) is the testing bench; share pieces through `apps/web/src/vision/` rather than copying.
- **Your cubes (`apps/web/src/settings/profiles.ts`):** on this device only, checked on load, names from `PROFILE_NAMES` (never typed). Usual-color cubes all match "Usual colors"; a scan matches a profile only with the same color words (`bestProfile`). Use `useActiveProfile()` for colors and `colorWord`/`faceWord` for color words; never assume the usual layout (the Beginner start face is `whiteFace()`).
- **Vision (`packages/vision`):** pure TypeScript, no DOM, runs in `apps/web/src/vision/worker.ts` via Comlink. Images are raw camera pixels (never mirrored). Test with the synthetic camera (`packages/vision/src/synthetic`; `scanLikeAPerson` does what the live scan asks, from start to finish) and the owner's real photos (`packages/test-fixtures/vision/photos/`, cropped to the cube, colors read by the owner). Never hand-label stickers yourself. Every change to vision should keep `npm run vision:report` at or above `packages/vision/accuracy-baseline.json` (`UPDATE_BASELINE=1` to raise it). The browser scan test uses Chrome's fake webcam playing a synthetic .y4m clip (made by `apps/web/e2e/support/fake-camera.ts`).
- **Vite build settings for cubing.js** (`apps/web/vite.config.ts`): `modulePreload: false` plus a separate `vite-preload-helper` chunk. Without both, cubing.js's search worker imports the main app bundle and crashes on `document`. The Diagnostics e2e test guards this. Don't remove either without rerunning it.
- **Browser test names:** a file named `*scan.spec.ts` (even `rescan.spec.ts`) runs only in the fake-camera project.
- **Tests:** unit tests next to the code (`*.test.ts`). Property tests with fast-check. Browser tests in `apps/web/e2e/`, including axe accessibility scans in every theme.
- **Formatting:** Prettier, 100 columns, double quotes, trailing commas.
- **Commits:** one per milestone (plus fixes). Author is the owner's GitHub noreply address, set in this repo's local git config.

## Deploy notes

- Testing deploy: the owner's existing Caddy fronts the stack (`deploy/front-proxy.Caddyfile.example`); our Caddy listens on `127.0.0.1:8088` HTTP-only.
- The PocketBase admin UI (`/_/`) is never public. Our Caddy returns 404 for it.
- See `deploy/README.md` and `docs/UPGRADES.md`.
