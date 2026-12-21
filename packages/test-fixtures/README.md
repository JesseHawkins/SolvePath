# Test fixtures

Real camera clips for the vision accuracy report (`npm run vision:report`).

- `vision/<name>.webm` (or `.mp4`): a "Six sides" scan. Hands and cube only. There are none yet.
- `vision/<name>.json`: the facts: the scramble done to a solved cube (white on top, green in front), which cube, the lighting, and whether the picture was flipped.

Record with the dev-only fixture recorder (`npm run fixtures:record`, then open the address it prints on your phone), and add clips with `npm run fixtures:add -- <clip> <facts.json>`. The right answer always comes from the scramble, never from labeling stickers by hand.

## Photos (`vision/photos/`)

Still photos of a real cube, used by `packages/vision/report/corner-photos.report.ts`. Each one is cropped to the cube, with everything around it filled with plain grey, so no faces or rooms are in the repo. The right colors come from the owner reading the cube by eye, never from our own code.

| File           | What it shows                                                                                 |
| -------------- | --------------------------------------------------------------------------------------------- |
| `corner-1.jpg` | A GAN cube with one corner toward the camera, upside down (one face on the bottom, two above) |
| `corner-2.jpg` | The same cube, the opposite corner, upright (white face with the logo on top)                 |
