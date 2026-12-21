# SolvePath

[![CI](https://github.com/JesseHawkins/SolvePath/actions/workflows/ci.yml/badge.svg)](https://github.com/JesseHawkins/SolvePath/actions/workflows/ci.yml)
[![CodeQL](https://github.com/JesseHawkins/SolvePath/actions/workflows/codeql.yml/badge.svg)](https://github.com/JesseHawkins/SolvePath/actions/workflows/codeql.yml)
[![Secret scan](https://github.com/JesseHawkins/SolvePath/actions/workflows/secrets.yml/badge.svg)](https://github.com/JesseHawkins/SolvePath/actions/workflows/secrets.yml)
[![License: MPL-2.0](https://img.shields.io/badge/license-MPL--2.0-blue.svg)](LICENSE)

**Point a camera at any 3x3 puzzle cube and get a path to solve it.** Learn five methods step by step, practice the hard parts, and time your solves. It runs in the browser, needs no install, collects no personal data, and never records your camera.

Built in six days by one person directing [Claude Code](https://claude.com/claude-code), with machine-verified algorithms, 900+ tests, and a written record of every decision. See [how it was built](docs/ai-workflow.md).

<p align="center"><img src="docs/images/solve.png" width="820" alt="The Solve page: a scrambled cube in 3D with the next move highlighted, the list of steps, and the plan for the Beginner method"></p>

## What it does

|                   |                                                                                                                                                                                                       |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Scan**          | The camera reads a real cube as you turn it. It works with non-standard colors, says "not sure" when it is, and asks for better light instead of guessing.                                            |
| **Solve**         | Pick a goal (solved, or one of 91 patterns) and a method: Beginner, 2-Look CFOP, Full CFOP, Roux, ZZ, or the shortest path. Follow along one move at a time on a 3D cube from your own point of view. |
| **Rescan**        | Lost your place? Rescan. It says whether you are on track, ahead, behind or made a mistake, and fixes the mix-up.                                                                                     |
| **Learn**         | Courses for every method, drills for each stage, algorithm trainers with spaced repetition, a "Next move?" quiz, and a Coach that tells you what to practice next.                                    |
| **Timer**         | Keyboard and touch, inspection, penalties, WCA and csTimer averages, sessions and charts. Import from csTimer.                                                                                        |
| **Make pictures** | Patterns made of 2 or 4 cubes, with the moves found by search, not typed.                                                                                                                             |
| **Look**          | Six themes, one of them made from a color you pick and always readable, ten wallpapers, and a UV look that moves to music.                                                                            |

<table>
  <tr>
    <td><img src="docs/images/home.png" alt="Home page"></td>
    <td><img src="docs/images/learn.png" alt="Learning Center"></td>
  </tr>
  <tr>
    <td><img src="docs/images/timer.png" alt="Timer"></td>
    <td><img src="docs/images/colors.png" alt="Themes and wallpapers"></td>
  </tr>
</table>
<p align="center"><img src="docs/images/phone-cube.png" width="260" alt="The virtual cube on a phone, scrambled, with the controls under it"></p>

## Promises

- **No download.** Phones, tablets and computers.
- **Camera video is never recorded, saved or uploaded.** Each picture is read once, on your device, then thrown away. In the Docker deploy, a strict Content Security Policy backs this up.
- **No ads, no trackers, no analytics.** Free to use and free to host.
- **No accounts, and no personal information asked for.** Your solves and settings stay in your browser.

## Built with AI, engineered like production

[`docs/ai-workflow.md`](docs/ai-workflow.md) has the full story. In short:

- **A written contract.** [`CLAUDE.md`](CLAUDE.md) holds the ground rules, the commands and the conventions the AI works under. Rules like "never invent a cube algorithm" exist because a language model would happily make one up.
- **A spec, then a verified plan.** Claude checked the spec against the real package registries and wrote [`PLAN.md`](docs/PLAN.md), with a table of 14 findings where the spec was wrong, out of date, or changed by the owner.
- **Gated milestones.** Ten milestones, each with passing tests, a changelog and a lessons entry. Fixes from the owner's try-outs follow as their own commits. Changes now go through pull requests.
- **Checks that do not trust the AI.** Every algorithm is applied to the cube model and compared to its published source or to what its lesson says it does. Every cube state is built from solved by legal moves. The cube model is checked against a second library.
- **Honest records.** [`LESSONS.md`](docs/LESSONS.md) logs the dead ends, the bugs that took longest, and where the AI was wrong.
- **Off the shelf first.** cubing.js, three.js, Dexie, Comlink, React Router. Custom code only where nothing good exists: the camera vision and the teaching solvers.

## How it works

```mermaid
flowchart LR
  CAM["Camera"] -- frames --> VW["Vision worker"]
  VW -- "cube + how sure" --> UI["React app"]
  UI -- "solve this" --> SW["Solver worker"]
  SW -- "plan: stages, moves" --> UI
  UI --> CUBE["3D cube"]
  UI <--> DB[("IndexedDB<br/>on this device")]
```

`packages/` is pure TypeScript with no DOM, and lint enforces it. Heavy work runs in Web Workers so a swipe never waits. More in [`docs/architecture.md`](docs/architecture.md).

| Package                           | Job                                                            |
| --------------------------------- | -------------------------------------------------------------- |
| [`cube-core`](packages/cube-core) | The cube model. Moves come from 3D geometry, not tables.       |
| [`algs`](packages/algs)           | Algorithm and pattern data, each with a source URL and a test. |
| [`solvers`](packages/solvers)     | Six ways to solve, rescan, and picture-making.                 |
| [`vision`](packages/vision)       | Camera frames to a cube state, with honest doubt.              |
| [`learning`](packages/learning)   | Courses, drills, spaced repetition, the Coach.                 |
| [`timer`](packages/timer)         | The timer state machine and the averages.                      |
| [`sources`](packages/sources)     | One interface for where a cube comes from.                     |

## Quality gates

| Gate                    | What it checks                                                                                                                                                                                                                                                                   | Where                                  |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Lint, format, types     | ESLint with jsx-a11y, Prettier, strict TypeScript with `noUncheckedIndexedAccess`                                                                                                                                                                                                | `ci.yml`                               |
| Unit and property tests | 900+ tests. Fast-check properties for the cube model, vision and themes                                                                                                                                                                                                          | `npm test`                             |
| Algorithm proof         | Each case algorithm is applied to the model and compared to its source's setup, with a count of every case. OLL, PLL and CMLL are also compared to the source's picture, and CMLL to a second source. Beginner and 2-Look algorithms are tested for what the lesson says they do | `packages/algs/src/verify.test.ts`     |
| Vision accuracy         | Synthetic scans must stay at or above a committed baseline. Two real photos and seven measured real scans are fixed tests                                                                                                                                                        | `npm run vision:report`                |
| Browser tests           | Playwright on desktop, a phone, and a fake webcam, under two base paths                                                                                                                                                                                                          | `npm run test:e2e`                     |
| Accessibility           | axe scans in every theme. WCAG AA contrast is a unit test for every theme                                                                                                                                                                                                        | `e2e/`, `tokens.test.ts`               |
| Docs do not drift       | A feature without a Guide entry, or a broken Guide link, fails CI                                                                                                                                                                                                                | `npm run check:guide`                  |
| Licenses                | Every npm package must have a license from an allow list                                                                                                                                                                                                                         | `npm run check:licenses`               |
| Deploy stack            | The real Docker Compose stack comes up healthy. Routes and security headers are checked. Browser tests run through Caddy                                                                                                                                                         | `ci.yml`                               |
| Code security           | CodeQL (`security-extended`)                                                                                                                                                                                                                                                     | `codeql.yml`                           |
| Secrets                 | gitleaks over the full git history                                                                                                                                                                                                                                               | `secrets.yml`                          |
| Supply chain            | Exact versions, lockfile, Actions pinned by SHA, Docker images by digest, weekly Dependabot PRs                                                                                                                                                                                  | [`docs/UPGRADES.md`](docs/UPGRADES.md) |
| Coverage                | v8 coverage report on every run                                                                                                                                                                                                                                                  | `ci.yml`                               |

## Run it yourself

You need [Node.js 24](https://nodejs.org/) (see `.nvmrc`).

```sh
npm ci          # install exact dependency versions
npm run dev     # http://localhost:5173
npm test        # unit tests
npm run ci      # the quick checks: lint, format, types, unit tests, guide, licenses, build
npm run build   # static site in apps/web/dist
```

- Try it on a phone over your Wi-Fi (the camera needs HTTPS): [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md).
- Host your own copy, static or with the Docker stack: [`deploy/README.md`](deploy/README.md).
- The retake-the-screenshots script: `node tools/screenshots.ts` (with a preview server running).

## Documentation

| Doc                                                                | For                                                            |
| ------------------------------------------------------------------ | -------------------------------------------------------------- |
| [`docs/ai-workflow.md`](docs/ai-workflow.md)                       | How this was built with Claude Code                            |
| [`docs/architecture.md`](docs/architecture.md)                     | The parts and why they fit this way                            |
| [`docs/PLAN.md`](docs/PLAN.md)                                     | Stack, data model, vision and solver design, risks, milestones |
| [`docs/LESSONS.md`](docs/LESSONS.md)                               | What worked, dead ends, bugs, where the AI was wrong           |
| [`docs/milestones/`](docs/milestones)                              | One changelog and try-list per milestone                       |
| [`CHANGELOG.md`](CHANGELOG.md)                                     | The short version                                              |
| [`SOLVEPATH_SPEC.md`](SOLVEPATH_SPEC.md)                           | The owner's original spec, with the working rules              |
| [`docs/guide/`](docs/guide)                                        | The in-app user Guide (Markdown, compiled at build time)       |
| [`SECURITY.md`](SECURITY.md), [`CONTRIBUTING.md`](CONTRIBUTING.md) | Reporting and contributing                                     |

## Status

Milestones M0 to M8.5 are built and tested. M5 to M8.5 are waiting on the owner's hands-on try-out, and the milestone files list what to try. Next is **M9, accounts and sync**. It changes the privacy model, so it waits for an explicit go.

Known limits: the vision report uses synthetic cubes. Real cubes are covered by two photos and seven measured scans, not by a library of real video. The server stack runs and passes health checks, but holds no app data yet.

## License

Code: [MPL-2.0](LICENSE). Guide and course text: CC BY 4.0 ([`docs/LICENSE-CONTENT.md`](docs/LICENSE-CONTENT.md)). Third-party licenses: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

SolvePath is not affiliated with any cube brand. It works with any 3x3 puzzle cube.
