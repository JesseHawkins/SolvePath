# Vision accuracy

Made by `npm run vision:report` (CI runs it too). Do not edit by hand.

A pretend person scans a synthetic cube and does what the app asks. The app's own scan code reads it.

## Two corners, in a bright, even room

16 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 2 | yes | yes | 87.7 |
| stickerless, daylight, flipped feed | yes | 2 | yes | yes | 83.8 |
| stickerless, warm | yes | 8 (low light: one side at a time) | yes | yes | 46.8 |
| stickerless, warm, flipped feed | yes | 2 | yes | yes | 95.2 |
| stickerless, dim | yes | 2 | yes | yes | 103.4 |
| stickerless, dim, flipped feed | yes | 8 (low light: one side at a time) | yes | yes | 55.3 |
| stickerless, glare | yes | 8 (low light: one side at a time) | yes | yes | 47.2 |
| stickerless, glare, flipped feed | yes | 2 | yes | yes | 81.5 |
| stickered, daylight | yes | 2 | yes | yes | 85.1 |
| stickered, daylight, flipped feed | yes | 2 | yes | yes | 92.5 |
| stickered, warm | yes | 8 (low light: one side at a time) | yes | yes | 46.1 |
| stickered, warm, flipped feed | yes | 2 | yes | yes | 92.2 |
| stickered, dim | yes | 2 | yes | yes | 96.4 |
| stickered, dim, flipped feed | yes | 8 (low light: one side at a time) | yes | yes | 51.0 |
| stickered, glare | yes | 8 (low light: one side at a time) | yes | yes | 45.5 |
| stickered, glare, flipped feed | yes | 2 | yes | yes | 82.5 |

## Six sides, with the light from one side

16 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 6 | yes | yes | 32.2 |
| stickerless, daylight, flipped feed | yes | 6 | yes | yes | 31.9 |
| stickerless, warm | yes | 6 | yes | yes | 32.4 |
| stickerless, warm, flipped feed | yes | 6 | yes | yes | 31.9 |
| stickerless, dim | yes | 6 | yes | yes | 35.9 |
| stickerless, dim, flipped feed | yes | 6 | yes | yes | 35.6 |
| stickerless, glare | yes | 6 | yes | yes | 31.7 |
| stickerless, glare, flipped feed | yes | 6 | yes | yes | 31.6 |
| stickered, daylight | yes | 6 | yes | yes | 33.4 |
| stickered, daylight, flipped feed | yes | 6 | yes | yes | 33.0 |
| stickered, warm | yes | 6 | yes | yes | 33.4 |
| stickered, warm, flipped feed | yes | 6 | yes | yes | 32.5 |
| stickered, dim | yes | 6 | yes | yes | 36.8 |
| stickered, dim, flipped feed | yes | 6 | yes | yes | 36.2 |
| stickered, glare | yes | 6 | yes | yes | 32.9 |
| stickered, glare, flipped feed | yes | 6 | yes | yes | 32.4 |

## Two corners, with the light from one side

11 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 7 (low light: one side at a time) | yes | yes | 40.4 |
| stickerless, daylight, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 39.3 |
| stickerless, warm | yes | 7 (low light: one side at a time) | yes | yes | 42.2 |
| stickerless, warm, flipped feed | **no** | 0 | **no** | **no** | 243.3 |
| stickerless, dim | **no** | 0 | **no** | **no** | 241.9 |
| stickerless, dim, flipped feed | **no** | 0 | **no** | **no** | 242.0 |
| stickerless, glare | yes | 7 (low light: one side at a time) | yes | yes | 40.7 |
| stickerless, glare, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 38.9 |
| stickered, daylight | yes | 7 (low light: one side at a time) | yes | yes | 44.2 |
| stickered, daylight, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 42.6 |
| stickered, warm | yes | 7 (low light: one side at a time) | **no** | yes | 41.7 |
| stickered, warm, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 40.4 |
| stickered, dim | **no** | 0 | **no** | **no** | 245.3 |
| stickered, dim, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 44.7 |
| stickered, glare | yes | 7 (low light: one side at a time) | yes | yes | 41.4 |
| stickered, glare, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 38.4 |

## Real clips

No real clips yet.
