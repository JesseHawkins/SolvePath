# Vision accuracy

Made by `npm run vision:report` (CI runs it too). Do not edit by hand.

A pretend person scans a synthetic cube and does what the app asks. The app's own scan code reads it.

## Two corners, in a bright, even room

16 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 2 | yes | yes | 88.2 |
| stickerless, daylight, flipped feed | yes | 2 | yes | yes | 83.3 |
| stickerless, warm | yes | 8 (low light: one side at a time) | yes | yes | 46.6 |
| stickerless, warm, flipped feed | yes | 2 | yes | yes | 96.2 |
| stickerless, dim | yes | 2 | yes | yes | 104.7 |
| stickerless, dim, flipped feed | yes | 8 (low light: one side at a time) | yes | yes | 52.1 |
| stickerless, glare | yes | 8 (low light: one side at a time) | yes | yes | 47.3 |
| stickerless, glare, flipped feed | yes | 2 | yes | yes | 82.8 |
| stickered, daylight | yes | 2 | yes | yes | 87.1 |
| stickered, daylight, flipped feed | yes | 2 | yes | yes | 93.6 |
| stickered, warm | yes | 8 (low light: one side at a time) | yes | yes | 47.1 |
| stickered, warm, flipped feed | yes | 2 | yes | yes | 92.7 |
| stickered, dim | yes | 2 | yes | yes | 100.3 |
| stickered, dim, flipped feed | yes | 8 (low light: one side at a time) | yes | yes | 51.7 |
| stickered, glare | yes | 8 (low light: one side at a time) | yes | yes | 46.1 |
| stickered, glare, flipped feed | yes | 2 | yes | yes | 83.8 |

## Six sides, with the light from one side

16 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 6 | yes | yes | 32.6 |
| stickerless, daylight, flipped feed | yes | 6 | yes | yes | 31.9 |
| stickerless, warm | yes | 6 | yes | yes | 32.3 |
| stickerless, warm, flipped feed | yes | 6 | yes | yes | 32.0 |
| stickerless, dim | yes | 6 | yes | yes | 36.3 |
| stickerless, dim, flipped feed | yes | 6 | yes | yes | 35.5 |
| stickerless, glare | yes | 6 | yes | yes | 31.6 |
| stickerless, glare, flipped feed | yes | 6 | yes | yes | 31.6 |
| stickered, daylight | yes | 6 | yes | yes | 33.5 |
| stickered, daylight, flipped feed | yes | 6 | yes | yes | 33.0 |
| stickered, warm | yes | 6 | yes | yes | 33.2 |
| stickered, warm, flipped feed | yes | 6 | yes | yes | 32.6 |
| stickered, dim | yes | 6 | yes | yes | 36.7 |
| stickered, dim, flipped feed | yes | 6 | yes | yes | 35.9 |
| stickered, glare | yes | 6 | yes | yes | 32.5 |
| stickered, glare, flipped feed | yes | 6 | yes | yes | 32.1 |

## Two corners, with the light from one side

11 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 7 (low light: one side at a time) | yes | yes | 40.8 |
| stickerless, daylight, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 39.5 |
| stickerless, warm | yes | 7 (low light: one side at a time) | yes | yes | 42.5 |
| stickerless, warm, flipped feed | **no** | 0 | **no** | **no** | 243.3 |
| stickerless, dim | **no** | 0 | **no** | **no** | 239.9 |
| stickerless, dim, flipped feed | **no** | 0 | **no** | **no** | 243.5 |
| stickerless, glare | yes | 7 (low light: one side at a time) | yes | yes | 40.9 |
| stickerless, glare, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 39.1 |
| stickered, daylight | yes | 7 (low light: one side at a time) | yes | yes | 43.0 |
| stickered, daylight, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 43.7 |
| stickered, warm | yes | 7 (low light: one side at a time) | **no** | **no** | 43.6 |
| stickered, warm, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 41.8 |
| stickered, dim | **no** | 0 | **no** | **no** | 244.6 |
| stickered, dim, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 44.7 |
| stickered, glare | yes | 7 (low light: one side at a time) | yes | yes | 41.5 |
| stickered, glare, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 41.0 |

## Real clips

No real clips yet.
