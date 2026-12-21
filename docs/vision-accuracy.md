# Vision accuracy

Made by `npm run vision:report` (CI runs it too). Do not edit by hand.

A pretend person scans a synthetic cube and does what the app asks. The app's own scan code reads it.

## Two corners, in a bright, even room

16 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 2 | yes | yes | 86.0 |
| stickerless, daylight, flipped feed | yes | 2 | yes | yes | 81.7 |
| stickerless, warm | yes | 8 (low light: one side at a time) | yes | yes | 46.0 |
| stickerless, warm, flipped feed | yes | 2 | yes | yes | 94.5 |
| stickerless, dim | yes | 2 | yes | yes | 101.4 |
| stickerless, dim, flipped feed | yes | 8 (low light: one side at a time) | yes | yes | 51.5 |
| stickerless, glare | yes | 8 (low light: one side at a time) | yes | yes | 46.8 |
| stickerless, glare, flipped feed | yes | 2 | yes | yes | 81.5 |
| stickered, daylight | yes | 2 | yes | yes | 83.8 |
| stickered, daylight, flipped feed | yes | 2 | yes | yes | 92.9 |
| stickered, warm | yes | 8 (low light: one side at a time) | yes | yes | 46.1 |
| stickered, warm, flipped feed | yes | 2 | yes | yes | 92.1 |
| stickered, dim | yes | 2 | yes | yes | 95.6 |
| stickered, dim, flipped feed | yes | 8 (low light: one side at a time) | yes | yes | 50.5 |
| stickered, glare | yes | 8 (low light: one side at a time) | yes | yes | 45.1 |
| stickered, glare, flipped feed | yes | 2 | yes | yes | 83.0 |

## Six sides, with the light from one side

16 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 6 | yes | yes | 32.1 |
| stickerless, daylight, flipped feed | yes | 6 | yes | yes | 32.0 |
| stickerless, warm | yes | 6 | yes | yes | 32.4 |
| stickerless, warm, flipped feed | yes | 6 | yes | yes | 32.1 |
| stickerless, dim | yes | 6 | yes | yes | 35.4 |
| stickerless, dim, flipped feed | yes | 6 | yes | yes | 35.3 |
| stickerless, glare | yes | 6 | yes | yes | 31.8 |
| stickerless, glare, flipped feed | yes | 6 | yes | yes | 31.6 |
| stickered, daylight | yes | 6 | yes | yes | 32.9 |
| stickered, daylight, flipped feed | yes | 6 | yes | yes | 32.9 |
| stickered, warm | yes | 6 | yes | yes | 34.3 |
| stickered, warm, flipped feed | yes | 6 | yes | yes | 35.5 |
| stickered, dim | yes | 6 | yes | yes | 35.9 |
| stickered, dim, flipped feed | yes | 6 | yes | yes | 35.5 |
| stickered, glare | yes | 6 | yes | yes | 32.3 |
| stickered, glare, flipped feed | yes | 6 | yes | yes | 32.0 |

## Two corners, with the light from one side

11 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 7 (low light: one side at a time) | yes | yes | 40.2 |
| stickerless, daylight, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 39.6 |
| stickerless, warm | yes | 7 (low light: one side at a time) | yes | yes | 42.1 |
| stickerless, warm, flipped feed | **no** | 0 | **no** | **no** | 246.6 |
| stickerless, dim | **no** | 0 | **no** | **no** | 238.8 |
| stickerless, dim, flipped feed | **no** | 0 | **no** | **no** | 240.5 |
| stickerless, glare | yes | 7 (low light: one side at a time) | yes | yes | 41.0 |
| stickerless, glare, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 38.8 |
| stickered, daylight | yes | 7 (low light: one side at a time) | yes | yes | 43.9 |
| stickered, daylight, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 44.5 |
| stickered, warm | yes | 7 (low light: one side at a time) | **no** | yes | 44.4 |
| stickered, warm, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 39.9 |
| stickered, dim | **no** | 0 | **no** | **no** | 241.7 |
| stickered, dim, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 44.3 |
| stickered, glare | yes | 7 (low light: one side at a time) | yes | yes | 41.3 |
| stickered, glare, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 38.4 |

## Real clips

No real clips yet.
