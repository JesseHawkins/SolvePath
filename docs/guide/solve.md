# Solving {#guide.solve}

SolvePath can show you how to solve your cube, one move at a time.

## Solve {#feature.solve}

Open **Solve** at the top of the page. First, get the cube you want to solve:

- **Scramble** mixes the cube up with a random scramble.
- **From a scan:** after you [scan your cube](#feature.scan), check the picture against your real cube. If it matches, press **Yes, solve it** and the Solve page opens with your cube already on it. See [From a scan to a solve](#solve.from-scan).
- You can also type moves, or turn the cube on the screen yourself.

Then pick [how to solve it](#settings.solve.method) and press **Solve it**. You can also pick a [pattern](#feature.patterns) as the goal instead of a solved cube.

Every algorithm SolvePath uses comes from a well-known cubing website, and a computer checks each one before it goes in the app. You'll never be shown moves somebody made up.

## From a scan to a solve {#solve.from-scan}

1. On the **Scan** page, scan your cube.
2. Under **What we read**, look at your cube laid flat. Check every side against your real cube. If a square is wrong, tap it and pick its real color, or press **Scan again**.
3. If it's right, press **Yes, solve it**. The Solve page opens with your cube on the screen.
4. Pick how to solve it, press **Solve it**, and follow along on your real cube. Hold it the way the first step says.

The [Scan Lab](#feature.scan-lab) also shows **moves that make this cube from a solved one**. Do those moves on a solved cube and you get the same cube. You can copy them and type them into the Solve page on any device: press **Reset** first, then type the moves and press **Do them**.

## Following along {#solve.follow}

Once the moves are ready, the cube on the screen shows you each one:

- The layer that turns is bright, and the rest of the cube is dimmed.
- An arrow shows which way it turns. You can pick the kind of arrow in [Arrows](#settings.cube.arrows).
- **Next** does the move. **Back** undoes it. The right and left arrow keys do the same.
- **Do this step** plays the rest of the step for you.
- **Start over** takes you back to pick a different cube or way to solve.

The **Steps** list shows every part of the solve, like "Cross" or "Pair 2". Tap a step to jump to it. Each step tells you what it's for, in plain words. When a step uses a named algorithm, like "OLL 27" or "T perm", you'll see its name, so you can look it up and learn it.

The first step tells you how to hold your cube. Do your moves holding it that way, and the real cube will match the one on the screen.

Each move is also said in plain words, like "Turn the right side up, away from you", with its letter after it (R). Clockwise and counterclockwise mean as you look at that side, except for the back, which we describe as you look at it from the front (the way the arrow shows it).

## Checking your cube {#solve.rescan}

The app can't see your hands, so sometimes your real cube and the one on the screen stop matching. **Check your cube** fixes that. Press **Rescan** (or the R key) to scan your cube, or **Type it in** to tap in its colors (it starts filled in with where your cube should be, so you only change what's different). Then press **Check it against my solve**, and we compare:

- **Right on track:** nothing to do.
- **Ahead or behind:** you did more moves than you pressed Next for, or fewer. We jump to where your cube really is.
- **A small mix-up** (up to 3 turns off): we add a **Fix the mix-up** step first, with the turns that put your cube back, then carry on. If the last turn just went the wrong way, we say so. You can also choose **Make a new plan instead**.
- **Quite different:** we load your cube as it is now. Press **Solve it** for a new plan. If parts are already done (like the cross), the new plan starts after them.

After a check, hold your cube the way the message says, like the cube on the screen.

## Quick check {#solve.quick-check}

A faster check, in a couple of seconds: show the camera just one side of your cube. Keep holding it the way you're solving, and turn it around so the side named on screen faces the camera, with the same color on top. If that side matches, you'll see **Looks right!** If not, do a full rescan to find out what's different. Press **Quick check** (or the Q key) any time. Right after you finish a step is a good time, and the app reminds you.

## Marks on the pieces each step works on {#solve.marks}

While you follow along, the pieces a step works on get colored rings (pink, teal, purple, black), like the corner and edge of a pair, or the two corners a step swaps. The rings stay on those pieces for the whole step, so you can watch how they move. Steps that only flip pieces over (like OLL) don't get rings. You can add your own marks too: see [Marking pieces](#feature.marks).

## Your cube is remembered {#solve.remembered}

The Solve page remembers your cube on this device: after a scan, when you go to Patterns and back, or when you close the page. It also remembers where you are when following along. It only changes when you change it: **Scramble**, **Reset**, typed moves, turning it yourself, or a new scan.

## How to solve it {#settings.solve.method}

- **Beginner:** layer by layer, the way most people learn first. You build a white cross on top, flip the cube over, then finish the white layer, the middle layer, and the yellow side. It takes more moves, but each step is easy to follow.
- **2-Look CFOP:** the first speedcubing method. A cross on the bottom, four corner and edge pairs, then the last layer in four short steps. There are 16 algorithms to learn for the last layer.
- **Full CFOP:** what fast cubers use. Like 2-Look CFOP, but the last layer takes just two steps, using 78 algorithms.
- **Roux:** build a block on the left and one on the right, then solve the top corners with one algorithm, then the last six edges with only M and U turns. M turns move the middle centers, so partway through, the middle centers can look out of place. That's fine: the last step puts them back.
- **ZZ:** first turn every edge the right way and put two bottom edges in a line. Then build each side with only L, U, and R turns, and finish with the last layer in two algorithms.
- **Shortest found:** the fewest moves we can find in half a second. It's great for checking a cube, but the moves are hard to learn from. We call it "shortest found" because there could be an even shorter way.

Your choice is saved on this device. When you practice a drill or a case from Learn, the Solve page uses that drill's own method instead (a Roux drill is solved with Roux), whatever you picked here.

## Cross color {#settings.solve.cross}

For CFOP, you can build the first cross on **white** (the usual way to learn), or on **any color**. With any color, SolvePath tries all six and picks the quickest. Fast cubers like to pick any color, but white is easier while you're learning.

Your choice is saved on this device.
