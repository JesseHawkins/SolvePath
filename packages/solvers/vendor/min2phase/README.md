# min2phase.js (vendored)

Kociemba's two-phase solver by Chen Shuang (author of csTimer). Used for the
"Shortest found" solver and for pattern goals (PLAN.md 6.2, 6.7).

- Source: npm `min2phase.js@0.0.4` (https://github.com/cs0x7f/min2phase.js).
- License: dual MIT or GPL-3.0 (stated in its `package.json` and README). We use it under MIT; see `LICENSE`.
- Original `min2phase.js` SHA-256: `d2290b47ccf0619ac9937d404ad2762eb0b9306d55a44b95be2f5a770a7ed550`.
- One change: the last three lines (`module.exports = min2phase`) are replaced by `export default min2phase;` so it loads as an ES module. Nothing else is touched.
- Wrapped and tested by `packages/solvers/src/shortest.ts`. Don't call it from anywhere else.
