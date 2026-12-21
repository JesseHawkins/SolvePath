# Changelog

Each milestone has its own detailed notes in [`docs/milestones/`](docs/milestones). This page is the short version. Dates are from the git history.

Versions follow the milestones: `0.<milestone>`. The app is not released as 1.0 yet.

## Unreleased

- Polish pass for the public repo: new README, architecture and AI workflow docs, security policy, contributing guide, CI additions (CodeQL, secret scan, coverage), Dependabot, issue and PR templates, README screenshots.
- Hardening: the camera turns off as soon as a scan finishes, fails, or you leave the page. The microphone and shared sound stay off once you stop them.
- Keyboard and screen readers: every page names its browser tab. A page change moves the focus to the heading. The arrow keys pick choices. Windows keep the keyboard inside.
- Fix: when something can't load or save, the app says so. Marking pieces with the arrow keys no longer steps through the plan.
- Fix: a scan starts over when you change the camera or the cube, so it never mixes two. If reading the picture breaks, the page says so and you can scan again.
- The vision accuracy report now tests the scan the app really uses, and does harder light too. The older, unused scan code is gone.
- Hardening: the containers run with fewer rights, a read-only disk, and limits. A missing file is a 404, not the home page. `make up` marks a build from uncommitted files as "dirty".
- Fix: new solves no longer go into a session you deleted. A file loads completely or not at all, and a csTimer file loaded twice doesn't double your solves.
- Fix: Solve never shows a plan for a different cube. A damaged saved plan no longer stops the page. A page that crashes now says so and offers a way on.
- Fix: the timer stays smooth and exact with thousands of solves. A hold that was long enough always counts. Changing the scramble kind never gets stuck.
- Fix: averages cut each time to hundredths first, like competitions (WCA 9f1). Some averages change by 0.01. Your saved times don't change.
- Fix: words that aren't moves always get the normal "can't read" message. A list of moves has a length limit.
- Fix: "Scan again" shows the camera picture again. A camera picked while another one starts is used.
- Hardening: test clips are copied without sound or hidden facts. CI checks the security headers. The static hosting steps name the headers to set.
- Fix: the Learn page now loads on demand, as intended. Five files had pulled it into the main bundle.
- Fix: a cube with two look-alike colors sometimes had a third color mixed into them, even with dots. When a scan is unsure, it now tries other ways to group the colors first. A clear scan works as before.
- Code layout: the 3D cube, Solve, Timer and Scan pages are split by job. Code and text that nothing used are gone. The app looks and works the same.

## 0.8.5 (2026-11-21) M8.5: Polish

- New look: blue-black base, sky-cyan accent, frosted cards, Space Grotesk and Inter.
- A side rail and wide pages on computers. Six themes including Custom, ten wallpapers, all WCAG AA.
- 91 patterns, and pictures made of 2 to 4 cubes.

## 0.8 (2026-11-20) M8: More methods

- Roux and ZZ solvers, with CMLL data checked against a second source.
- Courses and drills for both. Drills practice with their own method.

## 0.7 (2026-11-20) M7: Learning Center

- Courses: Notation, Beginner, 2-Look CFOP, Full CFOP.
- Stage drills, algorithm pages, "My algorithms", recognition and execution trainers.
- Spaced repetition (Leitner), the "Next move?" quiz, and the Coach, a rule-based recommender.

## 0.6 (2026-11-20) M6: Timer

- Keyboard and touch timer with inspection and penalties.
- WCA ao5 and csTimer-style longer averages, sessions, stats, a chart.
- JSON export and csTimer import, checked field by field.

## 0.5 (2026-11-20) M5: Scan, Follow, Rescan

- Follow mode from a real scan. Rescan tells you if you are on track, ahead, behind or made a mistake, and fixes it.
- Quick check. Practice positions. One interface for where a cube comes from (camera, typed, virtual, smart cube stub).

## 0.4 (2026-11-19) M4: Camera scan

- The Scan page: grip lesson, lighting coach, tap-to-fix, cube profiles, non-standard colors, marking mode, a manual net editor.

## 0.3 (2026-11-17 to 11-19) M3: Solvers and patterns

- Beginner, CFOP and Shortest solvers. Algorithm data with source URLs, machine-checked.
- Patterns, and Solve with the cube remembered between visits.
- Piece marks and cube looks.

## 0.2 (2026-11-17) M2: Vision spike

- Camera frames to a cube state, in a Web Worker, with honest doubt.
- A synthetic camera for tests, real-photo fixtures, and the Scan Lab test bench.

## 0.1 (2026-11-16) M1: Cube core and 3D cube

- The cube model (moves from 3D geometry), notation, and the 3D cube with swipe turns, Inspect mode and arrows.

## 0.0 (2026-11-16) M0: Scaffold

- Monorepo, strict TypeScript, ESLint, Prettier, CI, theme tokens with a contrast test, the compiled Guide, a Diagnostics page, and the Docker Compose stack.
