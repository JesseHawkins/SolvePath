# Vision accuracy

Made by `npm run vision:report` (CI runs it too). Do not edit by hand.

A pretend person scans a synthetic cube and does what the app asks. The app's own scan code reads it.

## Two corners, in a bright, even room

16 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 2 | yes | yes | 89.2 |
| stickerless, daylight, flipped feed | yes | 2 | yes | yes | 84.0 |
| stickerless, warm | yes | 8 (low light: one side at a time) | yes | yes | 47.0 |
| stickerless, warm, flipped feed | yes | 2 | yes | yes | 96.6 |
| stickerless, dim | yes | 2 | yes | yes | 106.8 |
| stickerless, dim, flipped feed | yes | 8 (low light: one side at a time) | yes | yes | 53.6 |
| stickerless, glare | yes | 8 (low light: one side at a time) | yes | yes | 48.1 |
| stickerless, glare, flipped feed | yes | 2 | yes | yes | 84.3 |
| stickered, daylight | yes | 2 | yes | yes | 86.5 |
| stickered, daylight, flipped feed | yes | 2 | yes | yes | 95.4 |
| stickered, warm | yes | 8 (low light: one side at a time) | yes | yes | 46.7 |
| stickered, warm, flipped feed | yes | 2 | yes | yes | 93.5 |
| stickered, dim | yes | 2 | yes | yes | 99.5 |
| stickered, dim, flipped feed | yes | 8 (low light: one side at a time) | yes | yes | 51.7 |
| stickered, glare | yes | 8 (low light: one side at a time) | yes | yes | 45.6 |
| stickered, glare, flipped feed | yes | 2 | yes | yes | 85.1 |

## Six sides, with the light from one side

16 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 6 | yes | yes | 33.1 |
| stickerless, daylight, flipped feed | yes | 6 | yes | yes | 32.7 |
| stickerless, warm | yes | 6 | yes | yes | 33.1 |
| stickerless, warm, flipped feed | yes | 6 | yes | yes | 32.9 |
| stickerless, dim | yes | 6 | yes | yes | 36.5 |
| stickerless, dim, flipped feed | yes | 6 | yes | yes | 36.1 |
| stickerless, glare | yes | 6 | yes | yes | 32.1 |
| stickerless, glare, flipped feed | yes | 6 | yes | yes | 31.8 |
| stickered, daylight | yes | 6 | yes | yes | 33.9 |
| stickered, daylight, flipped feed | yes | 6 | yes | yes | 33.0 |
| stickered, warm | yes | 6 | yes | yes | 33.3 |
| stickered, warm, flipped feed | yes | 6 | yes | yes | 32.5 |
| stickered, dim | yes | 6 | yes | yes | 37.3 |
| stickered, dim, flipped feed | yes | 6 | yes | yes | 36.1 |
| stickered, glare | yes | 6 | yes | yes | 32.9 |
| stickered, glare, flipped feed | yes | 6 | yes | yes | 32.5 |

## Two corners, with the light from one side

11 of 16 cubes read exactly right.

| Clip | Finished | Pictures | Whole cube right | Sure | ms per frame (this machine) |
| ---- | -------- | -------- | ---------------- | ---- | --------------------------- |
| stickerless, daylight | yes | 7 (low light: one side at a time) | yes | yes | 41.1 |
| stickerless, daylight, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 39.5 |
| stickerless, warm | yes | 7 (low light: one side at a time) | yes | yes | 42.6 |
| stickerless, warm, flipped feed | **no** | 0 | **no** | **no** | 245.5 |
| stickerless, dim | **no** | 0 | **no** | **no** | 244.8 |
| stickerless, dim, flipped feed | **no** | 0 | **no** | **no** | 244.7 |
| stickerless, glare | yes | 7 (low light: one side at a time) | yes | yes | 41.9 |
| stickerless, glare, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 40.0 |
| stickered, daylight | yes | 7 (low light: one side at a time) | yes | yes | 42.3 |
| stickered, daylight, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 42.0 |
| stickered, warm | yes | 7 (low light: one side at a time) | **no** | **no** | 42.0 |
| stickered, warm, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 40.7 |
| stickered, dim | **no** | 0 | **no** | **no** | 247.9 |
| stickered, dim, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 44.8 |
| stickered, glare | yes | 7 (low light: one side at a time) | yes | yes | 41.7 |
| stickered, glare, flipped feed | yes | 7 (low light: one side at a time) | yes | yes | 38.7 |

## Real clips

No real clips yet.
