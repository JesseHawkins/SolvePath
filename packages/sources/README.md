# @solvepath/sources

Where the app learns about the real cube (spec 5.3, built in M5).

- `StateSource`: the whole cube right now, as moves from a solved cube (Rule 3). The app has three: the camera scan (`/scan`), typing it in (`/scan/type`), and the virtual cube. The camera and typing are pages, so the Solve page asks for a rescan, the user goes there, and the answer comes back (`apps/web/src/solver/rescanInbox.ts`).
- `MoveSource`: turns as they happen. `MoveFeed` is a plain one anything can push turns into.
- Smart cubes: hooks only. `SMART_CUBE_ENABLED` is `false` and `SmartCubeStub` is never available.

## Adding a smart cube later

1. Write a driver that implements `SmartCubeDriver` (in its own file, one per cube brand). It connects with Web Bluetooth after a button press, turns the cube's messages into `Move`s, and pushes them into its `moves` feed with the time.
2. If the cube knows its own state, `readState` returns it as moves from solved (solve the cube's facelets with the solver's `setupFor`, as the scan does).
3. Check the library or protocol's license against `npm run check:licenses` first, and ask the owner before adding anything outside the list.
4. Add a setting (off by default) and a Guide entry, then turn on `SMART_CUBE_ENABLED`.
5. The Solve page can then follow along by itself: each turn from the feed moves the cursor when it matches the next step, and a turn that doesn't is a mistake to explain (the same words as a rescan).
