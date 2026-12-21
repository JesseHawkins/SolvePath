# Lessons learned

A candid log, updated at the end of every milestone. It's the raw material for the later "build this with me" guide, so it records what worked, the dead ends, the slow bugs, and what a person rebuilding this from scratch should do differently.

---

## Planning (before M0)

**What worked**

- **Checking every version against the real registries** (npm, GitHub releases, Docker Hub via `skopeo`) before writing the plan. Several "obvious" picks turned out to be wrong for November 2026 (see below). Guessing from memory would have baked those mistakes in.
- **Asking the owner a numbered list of questions**, each with a recommendation. Answers came back fast and short ("go with your picks"), and the list became a decisions table in the plan.
- **Writing down the owner's guiding principle** ("prefer mature, well-documented software") and applying it to every later choice.

**Decisions that changed**

- **Performance floor:** the spec said school Chromebooks and old iPads. The owner changed it to "an iPhone 14 Pro must be buttery smooth". That removed a lot of low-end workarounds before they were written. Lesson: confirm the target hardware early, with the owner's real devices.
- **Lint tooling:** I first recommended Biome + TypeScript 7. The owner asked for mature, well-documented tools, so we switched to ESLint + Prettier + TypeScript 6.0.3 (typescript-eslint doesn't support TS 7 yet).
- **Hosting:** first a `/cube/` folder on a shared host, then a subdomain. Browsers isolate storage by _origin_, not path, so a folder on a shared host lets every other page there read the app's data and login token. A subdomain fixes that for free.
- **Leaderboards:** the owner wanted them on by default with no speed floor. To stay privacy-friendly, names are hidden from logged-out visitors.

**Spec corrections found while verifying** (details in PLAN.md Section 1)

- TypeScript 7 is "latest" but incompatible with typescript-eslint.
- Framer Motion is now called `motion`.
- Playwright's fake camera reads only `.y4m`/`.mjpeg`, not MP4.
- PocketBase has no official Docker image, and no native passkeys.
- The taught grip covers the top and bottom centers, so only 4 centers can seed color clustering.

---

## M0: Scaffold

**What worked**

- **Node 24 runs TypeScript files directly** (type stripping). Tool scripts are plain `.ts` files run with `node tools/x.ts`: no build step, no ts-node, no tsx. Rule: only use erasable syntax (no `enum`), and import with the `.ts` extension.
- **Internal packages with no build step:** each `package.json` points `exports` at `src/index.ts`. Vite, Vitest, and `tsc` all follow it. Nothing to rebuild when a package changes.
- **Theme tokens in TypeScript with a contrast unit test.** The tokens are plain data, so a test checks WCAG contrast for every text/background pair in every theme. Tailwind's default palette is turned off, so raw colors can't sneak in.
- **axe accessibility scans in every theme, in e2e.** On its very first run it caught a real bug (next section).
- **Compiling the Guide at build time** (unified/remark) into HTML plus a search index. The browser does no Markdown parsing, raw HTML is stripped, and the anchor check is a simple regex script.
- **A Diagnostics page that runs cubing.js for real** (scramble, solve, verify) and an e2e test for it. It found the worst bug of the milestone within minutes of writing it.

**Bugs that took the longest**

1. **cubing.js's search worker crashed in the production build** with `document is not defined`, then "Module worker instantiation failed". Cause: cubing.js locates its worker file with `import.meta.resolve`, so Vite/Rolldown bundles that file as a normal chunk, not as a worker. Vite's little "preload helper" for lazy imports lived inside the main app bundle, so the worker imported the whole app, which touches `document`.
   - Dead end 1: `build.modulePreload: false` alone. The helper still lived in the main bundle and the worker still imported it.
   - Dead end 2: moving the helper into its own chunk alone. The worker then called the helper with real preload work, which again needs `document`.
   - Fix: **both together.** The helper goes in its own tiny chunk (`build.rolldownOptions.output.codeSplitting.groups`), _and_ `modulePreload: false`, so there's nothing to preload. Documented in `vite.config.ts`, `CLAUDE.md`, and `UPGRADES.md`.
   - Lesson: when a library starts its own workers, smoke-test it in the **production build**, not just the dev server. Dev worked fine.
2. **Light theme failed contrast on every page.** A small inline `<style>` in `index.html` set a dark background to avoid a white flash while loading. Unlayered CSS beats Tailwind's `@layer base` no matter the selector, so the dark background stayed in the light theme. Fix: scope it to `html[data-theme="dark"]`. Found by axe, not by eye.
3. **The dev-server e2e run failed once, then passed.** Vite optimizes dependencies on the first visit and reloads the page partway through. Not a bug, but it looks like one. Run e2e against the production build (which is what CI does).

**Surprises**

- **ESLint 9 is already deprecated on npm** ("no longer supported"). The plan said ESLint 9 because `eslint-plugin-jsx-a11y` doesn't list ESLint 10. We moved to ESLint 10.15.0 with an npm `overrides` entry for that plugin, after checking it uses none of the APIs ESLint 10 removed, and proving its rules still fire on a deliberately bad file.
- **TypeScript 6 changed defaults:** `types` now defaults to an empty list, so every tsconfig names its types (`vite/client`, `node`) explicitly. Being explicit is clearer anyway.
- **typescript-eslint's project service** finds the _nearest_ `tsconfig.json`. Test and build folders with different settings each need their own `tsconfig.json`, and root config files use a `defaultProject`.
- **cubing.js depends on its own copy of three.js (0.170.x).** We'll add our own three.js in M1. cubing's copy only matters if we import `cubing/twisty`, which we don't plan to. Check the bundle in M1.
- **The safety check in the AI tool blocked writing a file whose text contained `docker run --rm`**, reading it as a delete command. Writing that file with the file tool instead of a shell heredoc avoided the confusion.

**Found by the owner after M0 shipped**

- **Admin login always failed on the first real deploy.** The setup asked people to paste a bcrypt hash into `deploy/.env`. Hashes are full of `$` signs, which need careful quoting, and the example file's placeholder hash looked real enough to leave in place. Fix: `.env` now takes a plain letters-and-numbers password (`ADMIN_HOME_PASSWORD`), and the web container hashes it at startup (`deploy/web-entrypoint.sh`). Lesson: any setup step that needs a command run _and_ special quoting will be skipped or get mangled. Make the machine do it. CI tests the real flow (wrong password gets 401, right password gets 200).
- **Real devices passed the cubing.js check:** desktop Brave 138 ms, iPhone 14 Pro 401 ms, Pixel 250 ms (scramble, solve, and verify, including worker startup).

**Do differently next time**

- Start the e2e Diagnostics smoke test for any worker-using library on day one, and run it against `vite build` + `vite preview`.
- Put `html[data-theme=...]` on any pre-load inline CSS from the start.

---

## M1: Cube core and 3D cube

**What worked**

- **Computing moves from 3D geometry instead of typing permutation tables.** Each sticker gets a 3D position and direction; a move rotates the ones in its layers. Only 18 short lines describe all 54 moves (axis, layers, direction), and every one was right the first time. Typed-in tables are where cube programs usually hide their bugs.
- **One composition rule, written down at the top of `state.ts`:** `compose(a, b)` means "do a, then b", and a state is the result of doing moves on a solved cube. Every other function follows it. Mixing up the order is the classic bug here, and having one rule in one place avoided it.
- **Property tests over every kind of move** (fast-check). They caught a wrong assumption in a test within seconds (next section).
- **Learning the mapping to cubing.js instead of typing it in.** cubing.js numbers its pieces differently and doesn't export a facelet layout. We matched each of its corner and edge spots to ours by which face turns move it, then compared full states for 2,000 random sequences. It agreed on every piece and every twist, including our use of Kociemba's twist rule.
- **Using cubing.js where it's strong:** its notation parser (groups, commutators) and its csTimer-style key map (a public function, `cube3x3x3.keyMapping()`). Nothing copied, nothing to keep in sync.
- **A test that checks the Guide's key table against the real key map.** Docs that list keys go stale; this one can't.
- **Screenshots before calling it done.** The tests prove the logic, not the picture. A quick Playwright screenshot script showed the cube, the arrow, and the dimming were all right.

**Surprises**

- **Center labels can't be matched exactly.** When learning the center mapping to cubing.js, two matchings fit, not one. Swapping every center with the opposite one looks exactly the same under every slice and rotation. That's real math, not a bug: center data alone can't tell them apart. The test now expects exactly those two.
- **Slice moves break the usual parity rule.** M swaps four edges and four centers but no corners, so "corner parity equals edge parity" fails until the centers go back home. A property test found this on its first run. Rule: check cube invariants only after turning the centers home.
- **cubing.js's types don't match its runtime.** `Move.innerLayer` is typed `number | null`, but a move without a layer number has `undefined`. Our parser treats both the same.
- **Two copies of three.js after install.** cubing.js asks for `three@0.170`, so npm kept a second copy. An npm `overrides` entry fixes it, but npm kept the old copy because the lockfile already listed it. We had to remove those lockfile entries and reinstall. Then we checked the build's source maps to be sure only one copy ships.
- **react-three-fiber pulls in all of three.js** (about 250 kB gzipped), because it registers every three.js class. It's fine for a page that loads only when opened, but it means "tree-shaking" in the plan was wrong.
- **eslint-plugin-jsx-a11y doesn't treat `role="application"` as interactive,** even though that's the ARIA role for a custom widget that handles its own keys. Two rules are turned off on that one element, with a comment saying why.
- **The Guide anchor checker only allows lowercase** (`feature.virtual-cube`, not `feature.virtualCube`). The check caught it.

- **A swipe test failed once in CI, on mobile only, and never locally.** The canvas shows up before the 3D scene is ready to find stickers under a finger, so a very early swipe was ignored. Fix: the cube sets `data-ready` once swipes work, and tests wait for it. Lesson: "the element is visible" is not "the element is ready". Give anything that starts up in steps its own ready signal.

**Found by the owner after M1 shipped**

- **Turns looked instant.** The canvas only draws when something changes (to save battery). Each frame's time step is "time since the last frame", so the first frame of a turn after the cube sat still counted the whole idle gap, often seconds, and finished the turn at once. Turns only showed when moves came back to back. Our screenshot check couldn't catch it: the screenshot itself took longer than the turn. Fix: a new turn starts at zero on its first frame, and each frame's step is capped at 50 ms. Checked with a recorded video, cut into a contact sheet with ffmpeg, which showed the layer partway through the turn. Lesson: with on-demand drawing, never trust the first frame's time step. To check an animation, record video; screenshots are too slow.
- **No way to find whole-cube turns with a mouse.** "Swipe in the empty space" worked, but there wasn't much empty space and nothing hinted at it. Added room around the cube, right-drag and Shift-drag anywhere, and clearer help text.
- **x' and z' buttons were missing,** and two-layer moves (r, Rw) had no buttons at all. A plain list of buttons typed by hand is easy to get wrong; the buttons now come in three labeled groups (one layer, two layers, whole cube), and a browser test clicks every whole-cube button.
- **Whole-cube turns need a different arrow.** The owner suggested a curved arrow that wraps around the cube, longer than a face. It's in, and a unit test checks that the arc heads the way the cube turns at every point along it.
- **The highlight for r lit only the R layer.** The highlight now follows the move's layers, not its face letter.
- **The owner asked for a choice of arrow styles** (straight "section" arrows or circles on the turning face), and then narrowed it while the work was underway: circles only for the six outer faces. The faces you can't see were the hard part. A circle on the back face, drawn see-through, lands over the top face from our viewpoint. Making those circles faint helps, but it's the weakest spot in the design. Settings now use Zustand's `persist` middleware instead of hand-written localStorage code.
- **Floating see-through circles for hidden faces didn't look good.** The better answer came from the owner: an **Inspect** mode that spins only the view. Then every circle can lie flat on its own face, and hidden faces also get a straight arrow you can see from the normal view. The view and its arrows live in one three.js group, so spinning the view keeps the arrows on the right face for free. Letters keep meaning the normal view's faces, which matches how notation works: inspecting is looking, not turning the cube in your hands.
- **Half-turn arrows pointed one way and the cube turned the other.** The arrows followed the usual convention (R2 turns like R, clockwise), but the animation turned every half turn counterclockwise, because it used the move's end result (two quarter turns either way look the same once done). Both now get their direction from one value, `moveTurn().signedQuarterTurns`, and a test checks every move in both arrow styles against the animation. Lesson: when two pieces of code each decide the same thing (here, "which way does it turn?"), make one of them ask the other, and test that they agree.
- **Whole-cube turns were hard on a phone** (little empty space to swipe in, nothing for z). We chose two-finger gestures plus a row of buttons inside the view, not visible "zones" on the canvas, which would take room from layer swipes and invite mis-taps. The gesture math is a small pure function with unit tests. The browser test sends real two-finger touches through Chrome's DevTools protocol (`Input.dispatchTouchEvent`), which Playwright's own API can't do. One slip: my own test said a twist was counterclockwise when it was clockwise. The code was right. Lesson: for anything about screen directions, write the expected answer as a picture in words ("like a clock hand going from 9 to 10") before the number.
- **Then the owner simplified it:** whole-cube turns are buttons only, and swipes only turn layers. One clear rule ("swipe = layer, button = whole cube") beat three clever gestures. It also removed a whole class of mistakes, like a layer swipe that drifts off the cube turning into a whole-cube turn. Lesson: when an input is hard to discover, first ask whether it needs to be a gesture at all.

**Do differently next time**

- Write the screenshot script at the start of any visual work, not at the end.
- When adding a library that brings its own copy of a big dependency, check `npm ls <dep>` right away, not after building.

## M2: Vision spike

**What worked**

- **A synthetic camera first.** A small software renderer draws a scrambled cube in a hand, spinning and tipping, with lighting presets and a flipped feed. Every frame comes from a real cube state (Rule 3), so tests always know the right answer. It turned "does vision work?" into fast, repeatable unit tests and found most of the problems below before any real video.
- **Finding the face by its "comb".** Brute-force grid search kept getting stuck: the score drops sharply a few pixels off, so a coarse search lands next to the face, not on it. Adding up color edges by column and by row, then looking for four evenly spaced lines, finds the face fast and almost always on the first try. Search then nudges it into place. Face finding went from 17 ms to 4 ms.
- **Reading the most likely real cube, piece by piece,** instead of reading stickers and then repairing mistakes. Corners and edges are matched to their spots with the Hungarian algorithm, using how well every sticker fits. Every color then has exactly 9 stickers for free, hidden stickers (under fingers) are filled in by the cube's rules, and one misread sticker gets fixed without a special step.
- **A fake webcam in the browser test.** Chrome can play a .y4m video as its camera. We render a synthetic scan to .y4m once (cached), so the browser test runs the whole real path: camera, frame pump, worker, scan, and checks the exact cube.

**Surprises**

- **A face's score can't tell "held" from "mid-spin".** Some frames 15 to 45 degrees into a turn scored as high as held faces: a square grid finds a good-looking patch across two faces. Steadiness over several frames is what tells them apart. Our first test of this was unfair, too: turns ease in and out, so their first and last frames really are face-on.
- **A finger can hide more than a center.** When the top is tipped toward the camera, the finger also covers the edge sticker next to the center. Piece-by-piece reading handles it.
- **The mirror-image risk is about the flip setting, not the spin.** The plan said only the spin direction could tell a new-color cube from its mirror image. In fact, with the right flip setting there's only one answer, because the top and bottom can only be turned, never mirrored. With the wrong setting, every face is mirrored and the mirror-image cube fits perfectly. With known colors (the standard set or a saved profile), the mirror image has impossible centers, so the app can work out the flip by itself. Calibration only matters for brand-new color sets.
- **Real ambiguity exists.** If three hidden stickers sit on edges that all show the same visible color, those edges can be cycled into a different real cube that matches everything seen. A property test found it. Real grips hide at most two edge stickers, and that case always has one answer.
- **Brightening dark pictures broke other ones at first.** Brightening every frame on its own made the same color look different from face to face, which hurt color grouping. Brightening only dark pictures, and changing it slowly, fixed both. Real phone cameras also change exposure between faces, so watch for this in real clips.
- **Our own renderer was the slow part** (272 ms per frame, mostly the blurry background). Drawing the background once per scan made it 30 ms.
- **Tooling:** the vision package has no Node types (it runs in a worker), so the accuracy report lives in its own folder with its own tsconfig. Node can't run our packages directly (imports have no file extensions), so scripts that need them run under Vitest or Playwright, which can.

- **Real cameras aren't the synthetic camera.** The first real test failed in ways the simulation never showed: captures mid-turn, a guide that was too small, and a logo center cap that reads grey. A few real photos, labeled by the owner, taught more than many synthetic runs. Real photos (cropped to the cube) are now test fixtures.
- **Judge colors against each other.** This webcam pushes warm colors toward yellow: the owner's orange looks "yellow-ish", and I misread red as orange from the photo. Given a clear red and a clear yellow, the third warm color must be orange. Comparing all 54 stickers at once, with exactly 9 of each, does this by itself.
- **Center caps are not stickers.** Many cubes have round center caps, some with a logo. Read a center on a ring around the middle, never let centers decide the color groups, and match all six centers to groups at once, so an odd one just takes the group that's left.
- **A corner view looks the same after a third of a turn.** Any of three namings of the faces fits. That's harmless (the second picture's three possible turns cover it), but a check that compares points one by one must allow for it.
- **Label points the same way everywhere.** The upside-down corner first used the guide turned half a turn with its old point names, so it read faces in the wrong places. A hand-labeled test passed anyway. One helper (`upsideDown`) now does the turn and the renaming, for the finder and the tests.

- **"Sure" needs two checks.** Beating the runner-up isn't enough: when the colors are bad, every answer is bad, and the best can still win clearly. Also check that the colors fit the answer: a sticker given a color clearly farther away than another one means the colors and the cube disagree.
- **Washed-out pictures can't be fixed afterward.** When the camera maxes out, pale yellow, white, and salmon look the same. Ask for better light or another picture instead of trying to correct the colors.
- **A screen lights what faces it.** In a room lit only by the screen, a corner picture's top face points at the dark ceiling and comes out grey. The faces toward the screen were fine. So the fix was a different way to hold the cube, not better color math. Brightening a dim side doesn't work either: the light from above and the light in front are different colors, so the side's colors shift as well as darken.
- **Replayable numbers beat video clips.** Copying a scan's measured colors from Scan Lab let every real scan become an exact test, with no camera pictures to crop or keep private. Planned clip recording wasn't needed.
- **Let the owner judge "fast enough".** The Pixel took 62 ms per picture against a 25 ms budget, and the owner found it plenty fast. A budget is a guide; how it feels to the person using it decides.
- **Read the data before changing code.** Scan Lab's swatches carry the measured colors, which was enough to replay a bad scan exactly. Two "obvious" fixes (leaving out odd stickers, evening out each side) looked right and made things worse on real data.

**Do differently next time**

- Test with the real camera and real cube as early as possible, even roughly. A few photos would have changed the scan design before the synthetic camera was built.
- Write the fair test first. Twice a "failing" test was really a wrong expectation (mid-spin frames that were face-on, hidden stickers that were truly ambiguous). Ask "what would a perfect answer be here?" before blaming the code.

## M3: Solvers and patterns

**What worked**

- **Check algorithms against the source, not against themselves.** Each source also publishes a setup for every case and a picture of it. Comparing the algorithm's case with the setup's case, and with the picture, makes a typo show up even when the typo still keeps the first two layers. A second source agreeing on the same case number catches naming mix-ups.
- **Count the cases from the pieces.** Listing every way the top can be turned or arranged, then grouping by top turns, gives 57, 21, and 41 without trusting any list. Then "every case is there, once" is a real test.
- **Solve the cube as seen.** Relabeling the cube by where things are now (centers home) means one solver works in every hold, and algorithms with y, x, wide turns, and slices need no special handling. Work it out again after every stage.
- **Exact tables beat search when they're small.** A full table of cross move counts makes the best cross a simple walk downhill, with no search code to get wrong.
- **Measure before building a cache.** The tables build in about 50 ms, so the planned IndexedDB cache would have added a dependency for nothing.
- **Make the test's expectation fair.** Two test failures were the test's fault: a typo test that changed R2 into R2' (the same move) and a leading U (the free top turn), and a beginner check that expected one R' D' R D to twist a corner in place (it takes two or four).

**Surprises**

- **Random move lists are short by default.** fast-check's arrays favor short lists, so the first "random cube" averages were far too low. Give scrambles a minimum length.
- **Pages that build with JavaScript can still be read as data.** J Perm's algorithm lists are JavaScript files; reading them as text (never running them) gave clean data.

- **Test the deploy, not just the preview.** `vite preview` sends no security headers, so a font the deploy blocks looked fine in every local test. Running the browser tests against the real stack (watching console errors) found it.

- **Names are not colors.** A scan's state names stickers by where centers were held; the colors travel separately. Passing only the names between pages lost the colors, and every test passed because the test cube was always held the usual way. Test hand-offs with the cube held some other way, and compare real colors.

- **Save the cube as moves, not stickers.** Keeping the Solve cube as "moves from solved" made remembering it easy and kept Rule 3: a saved cube can only ever be one that legal moves make.
- **Two ways to do one thing drift apart.** "Six sides" and the low-light switch were two different flows. Starting the same session in a different step made them one, and halved what to test.
- **Marks belong to stickers, not places.** A state already says which sticker sits where, so a mark keyed by the sticker's own number follows the piece for free, through turns, jumps, reloads, and other pages.
- **Wait for the page, not the clock.** A test pressed arrow keys before the plan showed up and only passed by luck of timing. Wait for the thing the keys act on.

- **Color math needs `toneMapped: false`.** The inverted arrow's white went through the scene's tone curve and came out about 80% white, so the flip was off. Any material that does exact color math (blending tricks, pure colors) should skip tone mapping.
- **The deploy's security policy blocks `fetch("data:...")`.** A test that decoded screenshots that way passed locally and failed against the deploy. Decode with `atob` and a Blob instead.
- **Run the deploy tests before committing, not alongside.** A commit went in while the deploy run was still going, and that run found a failure.

- **A bar stuck to the bottom must come last.** `position: sticky; bottom: 0` only stops a bar from dropping below the screen. Anything after it scrolls it off the top.
- **A one-column grid needs `grid-cols-[minmax(0,1fr)]`.** Without it, the column grows to its widest item. On a phone that made the page wider than the screen, so the phone zoomed out and `innerHeight` came out bigger than the screen.
- **Test phone layouts by measuring, not by eye.** "Is it fully on screen" with `boundingBox()` against the viewport, at the smallest phone we support, caught both of the above.

**Do differently next time**

- Look for the source's setups and pictures first.
- When the owner says "it doesn't match", reproduce it in the browser with a cube held the way a person would hold it, and look at the screenshots before guessing. They are the best checks and were there all along.

## M4: Camera scan (product)

**What worked**

- **Decide in a pure function, then draw it.** "Which cube is this, and do we ask anything?" lives in `scan/decide.ts` with its own tests on made-up corner readings. The page only shows the answer, so the tricky cases (a saved odd cube, a new cube with the flip unknown) are tested without a camera.
- **Carry extra numbers through the same path as the colors.** Dot shares rode through the corner placing code as the first number of a color, so they land on exactly the right squares, mirrored and turned the same way, with no second copy of that code.
- **When colors can't decide, try both and let the rules pick.** Red and orange made the same color can't say which has the dots; trying both ways works because the wrong way is a mirror image, which no legal cube fits.

**Surprises**

- **Known colors from one cube can mislead a scan of another.** The flip was settled by matching the usual colors, which picks a side at random for a pink cube. Keeping the other-way answer let the app ask instead of guessing.
- **The synthetic camera's depth nudge for shine hid the dots.** Stickers are drawn a little nearer (so shine wins ties), so a dot "a hair above" was behind them. Put anything on a sticker clearly above it.
- **A black dot looks like the gaps between stickers.** Without the guide's hint, the grid fit locked onto a single sticker of a stickered cube with black dots. With the hint (as the app does) it's fine, and tests now fit the way the app fits.
- **A synthetic corner view isn't a steady corner fit yet.** It flickers between found and lost, so the browser test can't run a whole two-corner scan. Unit tests on readings and the owner's saved real scans cover it.
- **Formatting slipped through a commit** (PLAN.md in the M3-close commit). Run `npm run ci` before every commit, even a docs-only one.
- **"Closest of the usual six" isn't "the usual colors".** Profile matching only checked the layout, so a cube with pink for orange matched the usual cube. A match now also needs the same color words. The owner found this by asking how a second cube gets made, not by a test.
- **A picture next to words must show the words.** The grip lesson showed a cube alone, but the words talk about a hand, a phone, and turning it over. A lesson scene now draws all of them. Check a lesson by reading its words while looking at its picture.
- **Two swapped pieces cost only about two wrong squares** (another pair that looks almost the same gets swapped instead), just under the old popped-cube margin. Only one swap case was tested, and it happened to clear the margin. Test a few of each kind.

**Do differently next time**

- Measure what a setting does before picking its number (dot share, patch size): two rounds of measuring found the patch that works on both cube styles, where a guess picked one that fails on stickered cubes.
- Make testing tools easy to find. A small link at the bottom of a page was missed; a labeled section near the top wasn't.
- "We can't tell which one" is the start of the answer, not the end. A popped cube can't say which piece popped, but it can name one piece whose fix makes the cube solvable.

## M5: Scan, Follow, Rescan

**What worked**

- **Compare cubes up to how they're held.** The rescan compares the cube's pieces, not which way you hold it, so a cube picked up the other way round still counts as on track. The answer then says how to hold it.
- **Search from the real cube, not the plan.** Looking up to three turns away from the scanned cube, then matching against every step of the plan, finds "ahead", "behind", and small mistakes in one go, and the fewest-turns answer is the one a person most likely made.
- **Hand data between pages through a small inbox** (a session store with an id on each reading). The scan page doesn't need to know about the Solve page's plan, and the Solve page can take the reading when it's ready.
- **Practice positions reuse the setups we already check.** Each case's position is its source's own setup, which `verify.test.ts` already proves; the practice tests only check that the rest of the cube is as the case expects.

**Surprises**

- **React can run a page's first-draw code twice** (a lazy page drawn again after it loads). Taking the rescan reading in a `useState` starter lost it on the second run. Reading it without taking it, remembering the answer per reading id, and clearing it once it's shown fixed it.
- **An effect that returns a value crashes when the part goes away.** `useEffect(() => el.scrollIntoView())` returns whatever the call returns, and React tried to call it as the clean-up. Always give effects a body in braces unless the arrow returns a clean-up on purpose.
- **A test's "mistake" can be the plan's next move.** One extra D turn was what the plan did next, so the app rightly said "ahead". Tests that fake a mistake must pick a turn the plan doesn't do next.
- **Any browser test named `...scan.spec.ts` only runs with the fake camera** (the `testIgnore` pattern). `rescan.spec.ts` ran nowhere else; it's `follow.spec.ts` now.
- **`pkill -f` with a pattern that's also in the command kills its own shell** (again). Stop servers by their port's process id.

**Do differently next time**

- When a test times out waiting for a button, read the trace's console errors first: the page had crashed one step earlier.
- Scroll a new answer into a spot the sticky cube and buttons don't cover (`block: "end"` with a bottom scroll margin), and check it in a phone screenshot.

## M6: Timer

**What worked**

- **A pure state machine with times passed in.** Every event carries its own time, so tests can try "held 299 ms", "started at 15.001 s", and thousands of random event lists without waiting. The page only feeds it key presses, touches, and animation frames.
- **Check a convention against the other app's code, not memory.** csTimer's trimming (`Math.ceil(n / 100 * 5)`) and its export layout (phase ends last-first, timestamps in seconds) came straight from its source, so the import and the averages match what people see in csTimer.
- **Use the record shapes the plan already has.** The solves table is the PLAN's `solves` collection, so sync and accounts later need no new shapes.

**Surprises**

- **The same clock drawn twice confused the tests** (one on the page, one in focus mode). Draw it in one place at a time.
- **Unchecking a box at the bottom scrolls the page,** so a test's later "touch the timer here" landed off screen. Scroll a thing into view right before measuring where it is.
- **Spoken callouts can leave the device.** Some browsers send speech to an online voice. Beeps made in the browser stay private.

**Do differently next time**

- Write the browser test's helper (one full solve) first; every other timer test reused it.

## M7: Learning Center

**What worked**

- **Build the engine as a pure package first, then the pages.** Drills, case cubes, Leitner boxes, quiz questions, and the Coach were all tested before any page used them, so the pages were mostly layout.
- **Screenshots of every new page, desktop and phone.** They caught a stretched course card, a duplicated algorithm, a set button that didn't look picked, and an example cube that didn't match its lesson.
- **Check pictures against data the package already verifies.** Testing case pictures against `caseOf` (which is checked against each source's own picture) found two wrong ways of drawing them before anyone saw them.

**Surprises**

- **"Earlier stages done" can still leave whole-cube turns.** A Beginner corners drill cube still needed "turn it over" first, so the example played the corner moves on an unturned cube. Do every earlier stage (they're only turns of the whole cube) before showing a step.
- **Algorithms can start with y, end with the cube turned, or use wide moves.** Drawing a case by undoing its algorithm and then straightening the cube shows the wrong side. Draw the case as the verified package sees it (`caseOf`), and swap the colors to put yellow on top.
- **Two records saved in the same millisecond come back in any order.** Sort by time, then by number, and make new record times always go up.
- **A link's name includes its picture's label.** "T perm" didn't match a link named "T perm, seen from above T perm". Find cards by their text.
- **`npm run preview -- --port N` through a workspace drops the flag** and serves the wrong folder. Run `npx vite preview --port N` in `apps/web`.
- **More pages in one axe test can pass 30 seconds** when the whole suite runs at once. Give that test more time.

**Do differently next time**

- When a lesson shows a cube, check the first screenshot against the lesson's own words ("white on the bottom"). That would have caught the unturned example at once.

## M8: More methods (Roux and ZZ)

**What worked**

- **Measure before choosing a design.** The PLAN suggested IDA* with two small tables for each block. A 30-line timing test showed both searches under a millisecond, so there was no need for the bigger 8 MB table.
- **Define a step's goal by the moves that keep it.** "Edges turned right" in Roux is every position that U and M2 alone can solve. "Left and right edges in" is what M and U2 can solve, and edges still right. There's no orientation rule to get wrong, and each goal comes straight from a search.
- **One generic piece table (corners and edges both have 24 codes)** served Roux's two blocks and ZZ's two blocks with no special cases.
- **A second source for a set with no second CMLL list:** a 2x2 CLL list has the same corner cases, so matching cases (and groups) checks the first source independently.

**Surprises**

- **M turns move centers, and "as seen" names faces by their centers.** A cube with Roux blocks built looks turned over, so a solver that starts with "as seen" starts again from scratch. Keep the cube in one fixed hold after the start (the left and right centers never move), and let the hold search try middle centers a turn away.
- **"Shortest total" can undo finished work.** With a block already built, another hold was sometimes a move or two shorter overall, so a drill cube got solved from the start. Prefer the hold that keeps the most steps done, then the fewest moves.
- **A typo check can't be all-or-nothing when parts are free.** In CMLL, the edges and middle slice don't matter, so a changed move now and then makes another valid algorithm. The test checks the catch rate (over 97%) instead.
- **An x2 turn after a cube changes "as seen" by conjugation, not by nothing.** Test case cubes in the hold they were made in.

**Do differently next time**

- When a solver adds slice moves, test "solve again from after each stage gives zero moves for the done stages" right away. It found the centers problem and the "shortest total" problem at once.

## M8.5: Polish

**What worked**

- **A/B swatch rounds before code.** Four short rounds on a design canvas settled the look (colors, depth, glow, borders, layout of each page). Building it afterward was mostly swapping class strings.
- **Shared style classes instead of per-page strings.** Thirteen pages each had their own `button` and `panel` strings. One scripted swap to `sp-btn`, `sp-card`, and friends means the next change to the look is one file.
- **Generate data with a search, check it with a separate test.** The mosaic moves come from a block search; a different, simple test (turn the cube from solved, read the face) checks them. Neither trusts the other.
- **Read source pictures sticker by sticker.** The pattern reader was first checked on the 15 patterns we already had (it matched all 15), and only then used on the rest. It caught 11 published patterns whose moves don't make their own picture.

**Surprises**

- **A typed array's `.map` returns a typed array.** Mapping cube stickers to face letters with `Uint8Array.map` silently gave zeros. Use `Array.from(array, fn)`.
- **`display: contents` makes a column's panels part of the outer grid,** which is how one set of panels can be two side columns on a computer and one column (in its own order) on a phone. Don't put it on elements with a role (a `nav` or `fieldset`), only plain wrappers.
- **A fieldset's legend sits on the card's border** unless it floats. `.sp-card > legend` floats it inside.
- **Moving a panel into one branch can hide it in the other.** The rescan answer was only drawn while following a plan, so "a very different cube" (which ends the plan) showed nothing. A browser test caught it.

**Do differently next time**

- When splitting a page into columns, list every panel and the states it shows in (following or not, done or not) first, so none ends up only in one state.

---

## Portfolio review (after M8.5)

- **Turning a device on is a question, not a command.** The browser can wait minutes for an answer about the camera or the microphone. By then the person may have left. Number each request, and turn off at once whatever answers an old one. The camera is now tied to the picture that shows it: no picture, no camera.
- **Check that saved things still fit together, not only that each one can be read.** The saved cube and the saved plan were both fine alone, but the plan was for another cube. The page now compares them before it uses the plan, and also when a slow answer comes back.
- **A worker that breaks never answers.** The page waited for it forever, with the camera on. Listen for the worker's `error` event, put it away, and start a new one for the next try.
- **Let only the ticking part tick.** The running clock redrew the whole Timer page 60 times a second, and each redraw worked out every average again. With 5,000 solves that took over half a second each time. The clock is now its own small component.
- **An event's `timeStamp` says when a key was really pressed, even on a slow page.** But it can come from another clock, as it does in jsdom, so check that it makes sense before you use it.
- **Test the path people use.** The accuracy report said 16 of 16, but for an older scan the app no longer ran. On the live scan it's 16 of 16 in good light and 11 of 16 with light from one side. One of the misses reads four squares wrong and outlines only one of them.
- **A random test that fails once is a find, not bad luck.** The marking test failed on one CI run in many. Running it again would have made it green. Its saved example showed a real bug: with two look-alike colors, noise picked where the sixth color group started, about 1 cube in 3,700. The first fix, "keep the tightest groups", passed that test and broke a real photo. The cube's own rules are the better judge, and only when the scan is unsure.
