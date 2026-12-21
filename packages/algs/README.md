# @solvepath/algs

Verified algorithm and pattern data, plus the tests that prove each one does what its name says (PLAN.md 7).

- `data/oll.json`, `pll.json`, `cmll.json`, `f2l.json`: every case, with the source's setup and up to three algorithms, each with its source URL. All but F2L also have the source's picture. CMLL also has a second source for each case.
- `data/twolook.json`, `beginner.json`: the 2-Look CFOP and Beginner algorithms.
- `data/patterns.json`: 91 patterns, each with the net read from the source's picture.
- `src/cases.ts`: telling cases apart, and counting every case that exists.
- `src/verify.test.ts`, `src/patterns.test.ts`: the checks. CI fails on any mismatch.
- `data/practice.json`, `src/practice.test.ts`: practice positions, and the check that each one comes from its source's setup.
- `data/mosaics.json`, `src/mosaics.ts`: pictures made of 2 or 4 cubes. The pictures are our own. `npm run mosaics:make` finds the moves.
