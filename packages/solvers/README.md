# @solvepath/solvers

Works out how to solve a cube, and explains it stage by stage. Pure TypeScript. The app runs it in a Web Worker.

| File                            | What it does                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------- |
| `solve.ts`                      | The way in: a cube, a method and a goal go in, a plan comes out.                |
| `plan.ts`                       | What a plan is: stages, each with moves and the pieces it works on.             |
| `beginner.ts`, `cfop.ts`        | Beginner, 2-Look CFOP and Full CFOP.                                            |
| `roux.ts`, `zz.ts`, `blocks.ts` | Roux and ZZ, and the block search they share.                                   |
| `shortest.ts`                   | The fewest moves found in a time limit (two-phase search).                      |
| `edgetables.ts`, `tracker.ts`   | Tables for the cross search, and the cube as it's held after each stage.        |
| `rescan.ts`, `progress.ts`      | Is a rescanned cube on track, ahead, behind or mixed up? Which stages are done? |
| `goals.ts`, `mosaic.ts`         | Solving to a pattern, and finding moves for pictures made of several cubes.     |
| `preferred.ts`                  | The algorithms a person picked for themselves.                                  |
| `benchmark.ts`                  | The timing test behind the Benchmark page.                                      |
| `vendor/min2phase/`             | The two-phase solver by Chen Shuang (MIT).                                      |

`methods.test.ts` solves 1,000 random cubes with each method and checks every plan on the cube model.
