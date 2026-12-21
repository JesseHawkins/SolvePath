# @solvepath/vision

Turns camera pictures into a cube, and says when it isn't sure. Pure TypeScript, no DOM. The app runs it in a Web Worker.

`cornersession.ts` is the live scan. It gets one frame at a time and says what to show next: line up, hold still, turn over, or one more side. Two pictures of opposite corners show all six sides. "Six sides" asks for each side by itself.

| File                        | What it does                                                             |
| --------------------------- | ------------------------------------------------------------------------ |
| `corner.ts`, `grid.ts`      | Find a corner or one side of the cube in a picture.                      |
| `guide.ts`, `capture.ts`    | Is the cube lined up with the guide and still enough to take?            |
| `light.ts`                  | One light tip at a time: too dark, too bright, light behind, too yellow. |
| `color.ts`, `sample.ts`     | Read each square's color, away from logos and shine.                     |
| `twocorner.ts`, `pieces.ts` | Find the real cube that fits the colors best, piece by piece.            |
| `mark.ts`                   | Find dots put on one color, when two colors look alike.                  |
| `check.ts`, `quickcheck.ts` | Compare a scan with a known cube, or check just one side.                |
| `calibrate.ts`              | Is the camera's picture flipped left to right?                           |
| `synthetic/`                | A pretend camera that draws known cubes, so tests know the right answer. |

`npm run vision:report` measures accuracy and fails if it drops below `accuracy-baseline.json`. Real photos and measured real scans are in [`test-fixtures`](../test-fixtures).
