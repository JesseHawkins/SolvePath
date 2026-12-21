# Vision accuracy

Made by `npm run vision:report` (CI runs it too). Do not edit by hand.

A pretend person scans a synthetic cube and does what the app asks. The app's own scan code reads it.

## Two corners, in a bright, even room

16 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 2 | yes | yes | 86.2 |
| stickerless, daylight, flipped feed | yes | 2 | yes | yes | 81.3 |
| stickerless, warm | yes | 8 (low light: one side at a time) | yes | yes | 46.2 |
| stickerless, warm, flipped feed | yes | 2 | yes | yes | 94.6 |
| stickerless, dim | yes | 2 | yes | yes | 103.0 |
| stickerless, dim, flipped feed | yes | 8 (low light: one side at a time) | yes | yes | 52.1 |
| stickerless, glare | yes | 8 (low light: one side at a time) | yes | yes | 47.2 |
| stickerless, glare, flipped feed | yes | 2 | yes | yes | 82.4 |
| stickered, daylight | yes | 2 | yes | yes | 84.1 |
| stickered, daylight, flipped feed | yes | 2 | yes | yes | 92.2 |
| stickered, warm | yes | 8 (low light: one side at a time) | yes | yes | 45.9 |
| stickered, warm, flipped feed | yes | 2 | yes | yes | 91.6 |
| stickered, dim | yes | 2 | yes | yes | 99.3 |
| stickered, dim, flipped feed | yes | 8 (low light: one side at a time) | yes | yes | 51.0 |
| stickered, glare | yes | 8 (low light: one side at a time) | yes | yes | 45.2 |
| stickered, glare, flipped feed | yes | 2 | yes | yes | 81.5 |

## Six sides, with the light from one side

16 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 6 | yes | yes | 33.9 |
| stickerless, daylight, flipped feed | yes | 6 | yes | yes | 32.3 |
| stickerless, warm | yes | 6 | yes | yes | 32.7 |
| stickerless, warm, flipped feed | yes | 6 | yes | yes | 32.4 |
| stickerless, dim | yes | 6 | yes | yes | 36.0 |
| stickerless, dim, flipped feed | yes | 6 | yes | yes | 37.3 |
| stickerless, glare | yes | 6 | yes | yes | 34.8 |
| stickerless, glare, flipped feed | yes | 6 | yes | yes | 34.7 |
| stickered, daylight | yes | 6 | yes | yes | 33.6 |
| stickered, daylight, flipped feed | yes | 6 | yes | yes | 33.4 |
| stickered, warm | yes | 6 | yes | yes | 33.6 |
| stickered, warm, flipped feed | yes | 6 | yes | yes | 32.8 |
| stickered, dim | yes | 6 | yes | yes | 36.4 |
| stickered, dim, flipped feed | yes | 6 | yes | yes | 35.6 |
| stickered, glare | yes | 6 | yes | yes | 32.4 |
| stickered, glare, flipped feed | yes | 6 | yes | yes | 32.1 |

## Two corners, with the light from one side

11 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 7 (low light: one side at a time) | yes | yes | 40.4 |
| stickerless, daylight, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 39.2 |
| stickerless, warm | yes | 7 (low light: one side at a time) | yes | yes | 42.2 |
| stickerless, warm, flipped feed | **no** | 0 | **no** | **no** | 239.4 |
| stickerless, dim | **no** | 0 | **no** | **no** | 241.0 |
| stickerless, dim, flipped feed | **no** | 0 | **no** | **no** | 267.0 |
| stickerless, glare | yes | 7 (low light: one side at a time) | yes | yes | 40.9 |
| stickerless, glare, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 38.9 |
| stickered, daylight | yes | 7 (low light: one side at a time) | yes | yes | 41.4 |
| stickered, daylight, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 41.8 |
| stickered, warm | yes | 7 (low light: one side at a time) | **no** | yes | 44.5 |
| stickered, warm, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 40.3 |
| stickered, dim | **no** | 0 | **no** | **no** | 241.2 |
| stickered, dim, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 44.6 |
| stickered, glare | yes | 7 (low light: one side at a time) | yes | yes | 41.3 |
| stickered, glare, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 38.4 |

## Real clips

No real clips yet.
