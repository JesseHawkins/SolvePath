# @solvepath/algs

Verified algorithm and pattern data, plus the tests that prove each one does what its name says (PLAN.md 7).

- `data/oll.json`, `pll.json`, `f2l.json`: every case, with the source's setup and picture, and up to three algorithms, each with its source URL.
- `data/twolook.json`, `beginner.json`: the 2-Look CFOP and Beginner algorithms.
- `data/patterns.json`: 15 patterns, each with the net read from the source's picture.
- `src/cases.ts`: telling cases apart, and counting every case that exists.
- `src/verify.test.ts`, `src/patterns.test.ts`: the checks. CI fails on any mismatch.

Practice positions come in M5.
