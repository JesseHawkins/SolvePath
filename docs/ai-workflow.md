# How this was built with AI

SolvePath was built by one person directing [Claude Code](https://claude.com/claude-code). Claude wrote nearly all of the code. The owner wrote the spec, made the product calls, tried the camera milestones on real phones, and could say no at every gate.

This page shows the method. The point is not "AI wrote an app". The point is that a **written contract, hard gates and machine checks** turn an AI into something you can trust with a 45,000-line codebase.

## The numbers

|                    |                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------- |
| Elapsed            | 6 days of commits (Nov 16 to 21, 2026)                                                  |
| Milestones         | 10 (M0 to M8.5), each with a changelog                                                  |
| Size               | about 45,000 lines of code and docs                                                     |
| Tests              | 900+ unit and property tests, 13 browser test files                                     |
| Decisions on paper | [`PLAN.md`](PLAN.md): 733 lines. [`LESSONS.md`](LESSONS.md): a candid log per milestone |

## The loop

```mermaid
flowchart LR
  S["Owner writes the spec<br/>SOLVEPATH_SPEC.md"] --> P["Claude verifies it against<br/>real registries, writes PLAN.md,<br/>lists corrections"]
  P --> A{"Owner approves"}
  A --> M["One milestone:<br/>build, test, document"]
  M --> G["Gate: tests pass, build works,<br/>changelog, lessons, one commit"]
  G --> T["Owner tries it on real devices"]
  T -- "fixes" --> M
  T -- "go" --> M2["Next milestone"]
```

### 1. A spec with rules, not just features

[`SOLVEPATH_SPEC.md`](../SOLVEPATH_SPEC.md) opens with eleven working rules. Three of them do most of the work:

- **"Never invent cube algorithms."** Every named algorithm must be machine-verified. A made-up algorithm is the most likely silent bug in a cube app, and language models are good at producing plausible ones.
- **"Every cube state comes from solved via legal moves."** No editing stickers. Every state is reachable by construction.
- **"Verify, don't assume."** Check each library's version, license and maintenance before adopting it. Pin exact versions. If the spec is wrong, say so.

### 2. Claude checked the spec, and found it wrong in places

Before writing code, Claude read the real package registries and produced [`PLAN.md`](PLAN.md) with a corrections table (Section 1). Examples:

| Spec said                                   | Reality                                             | Result                                           |
| ------------------------------------------- | --------------------------------------------------- | ------------------------------------------------ |
| Use TypeScript (latest)                     | TypeScript 7 is incompatible with typescript-eslint | Pinned TypeScript 6.0.3                          |
| Playwright fake camera takes fixture videos | Chromium reads only Y4M or MJPEG                    | The test renders a synthetic scan to Y4M, cached |
| Use PocketBase in Docker                    | There is no official image                          | A small image of our own, pinned by digest       |
| Use the 6 centers to seed color groups      | Fingers hide 2 of the 6 centers in the taught grip  | Seed 4, learn the other 2 from the data          |
| Older iPads are the speed floor             | **Owner:** make it an iPhone 14 Pro                 | Removed a pile of low-end workarounds            |

The human stayed in charge of the calls that matter. When Claude first recommended Biome with TypeScript 7, the owner asked for mature, well-documented tools, and the plan changed to ESLint and Prettier. That preference ("prefer off-the-shelf") is now written into `CLAUDE.md`, and it shaped every later choice.

### 3. One milestone at a time, with a gate

Ground rule 1 in [`CLAUDE.md`](../CLAUDE.md): each milestone ends with passing tests, a working build, a changelog in [`milestones/`](milestones), updated lessons, an updated "Current milestone", and a commit. Fixes that came out of a try-out are commits of their own. Then Claude **stops for the owner**. It does not start M9 (accounts) without asking, because that changes the privacy model (ground rule 5).

### 4. The owner tries it on real devices

Milestones M2 to M4 (the camera) were shaped by real use. The first real test failed in ways the simulation never showed: captures taken mid-turn, a guide that was too small, a logo on the center cap that read as grey. The owner's photos and measured scans became test fixtures. Several commits in the history are named for it, such as "M2 (owner test 1)" and "M4 closed: the owner's review fixes".

The look (M8.5) was chosen in four A/B rounds on a swatch canvas, then built. The brief was one line: geometric and modern, not cluttered, not sterile.

### 5. Autonomy with a paper trail

M5 to M8 were built while the owner was away, overnight and over a day. The standing instruction: make the call, lean toward an easy and polished experience, and write every judgment call into the milestone file under "Decisions". The owner reads those lists on return and overrules any of them. Each file ends with a try-list, so the review is a checklist. [`M08.md`](milestones/M08.md) is a good example: Roux and ZZ, with every trade-off written down.

## The contract: `CLAUDE.md`

[`CLAUDE.md`](../CLAUDE.md) is the file Claude reads at the start of every session. It holds:

- **Ground rules**: free and open source only, no trackers, never a cube brand name in the app's name or logo, no family names or hostnames in committed files, ask before changing privacy.
- **Commands**: every task is one command, so Claude never guesses.
- **Conventions that carry weight**, each earned by a real bug: colors only from theme tokens, all UI text in one typed file, every feature has a Guide entry that CI checks, the Vite settings that keep cubing.js's worker from crashing.
- **Current state**: which milestone, what is waiting on the owner.

It is kept current at every milestone. A fresh session can pick up work without a handover.

## Why the output can be trusted

AI-written code needs checks that do not depend on the AI being right. These do not:

| Risk                                    | Check                                                                                                                                                                                                                                                                |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A made-up or mistyped algorithm         | `verify.test.ts` applies each one to the cube model. Case algorithms must match the source's own setup and a count of every case. OLL, PLL and CMLL must match the source's picture too, and CMLL a second source. F2L has neither a picture nor a second source yet |
| An impossible cube state                | States only come from solved by legal moves. Tests assert it                                                                                                                                                                                                         |
| A cube model with a subtle bug          | A property test checks it against cubing.js on random move sequences                                                                                                                                                                                                 |
| Vision that "mostly works"              | `npm run vision:report` must stay at or above a committed baseline. A synthetic camera renders known cubes, so every test knows the right answer                                                                                                                     |
| Hand-labelled test data                 | Never. The owner reads colors off real photos. The AI never labels stickers                                                                                                                                                                                          |
| Unreadable colors in a theme            | A test checks WCAG AA contrast for every theme, and for 2,000 random custom colors                                                                                                                                                                                   |
| Accessibility regressions               | axe scans run in every theme                                                                                                                                                                                                                                         |
| Doc drift                               | `check:guide` fails if a feature has no Guide entry or a link is broken                                                                                                                                                                                              |
| A bad dependency                        | `check:licenses` fails on any license off the allow list                                                                                                                                                                                                             |
| Behavior that only breaks in production | Browser tests run against the production build, under two base paths, and again through the real Caddy stack                                                                                                                                                         |

## Where the AI was wrong

A portfolio that shows only wins is a brochure. These are from [`LESSONS.md`](LESSONS.md):

- **It misread a photo.** Claude called a red sticker orange. The fix was a rule, not a retry: judge colors against each other, because exactly 9 stickers of each color must exist.
- **Two "obvious" fixes made vision worse.** Dropping odd stickers and evening out each side both looked right and lost accuracy on real data. The lesson: read the data before changing code. Replayable measured scans now serve as exact tests.
- **Tests with a wrong expectation.** Twice a failing test was the test's fault (mid-spin frames that were really face-on, hidden stickers that were truly ambiguous). Now: ask "what would a perfect answer be?" before blaming the code.
- **A bug that only showed in production.** cubing.js's search worker crashed in the built app but not in dev. It took two attempts that each failed alone. The fix needed both settings together, and a Diagnostics page with a browser test now guards it.
- **A guess that axe caught.** A "no white flash" inline style broke the light theme on every page. Contrast tests found it, not eyes.

## What the human did

- Wrote the spec and the rules.
- Chose the performance floor, the tools, the look and the privacy promises.
- Answered Claude's numbered questions (each with a recommendation) in a few words.
- Tried M1 to M4 on real phones and a real cube, and said what felt wrong. M5 to M8.5 are next.
- Held back M9 until the privacy question is settled.

## Honest limits

- Work went straight to `main` before this repo had CI history. From the polish pass on, changes go through pull requests with CI.
- The vision report has synthetic cubes only. Two real photos and seven measured real scans are fixed tests. There is no library of real video clips yet.
- Milestones M5 to M8.5 are built and tested, and are waiting on the owner's hands-on try-out.
- Accounts, sync and leaderboards (M9 and later) are planned, not built. The server stack runs and passes health checks, but it holds no app data yet.
