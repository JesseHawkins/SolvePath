# Solving {#guide.solve}

SolvePath can show you how to solve your cube, one move at a time.

## Solve {#feature.solve}

Open **Solve** at the top of the page. First, get the cube you want to solve:

- **Scramble** mixes the cube up with a random scramble.
- **From a scan:** after a scan in the [Scan Lab](#feature.scan-lab), check the picture against your real cube. If it matches, press **Yes, solve it** and the Solve page opens with your cube already on it. See [From a scan to a solve](#solve.from-scan).
- You can also type moves, or turn the cube on the screen yourself.

Then pick [how to solve it](#settings.solve.method) and press **Solve it**. You can also pick a [pattern](#feature.patterns) as the goal instead of a solved cube.

Every algorithm SolvePath uses comes from a well-known cubing website, and a computer checks each one before it goes in the app. You'll never be shown moves somebody made up.

## From a scan to a solve {#solve.from-scan}

1. In the **Scan Lab**, scan your cube.
2. Under **Is this your cube?**, look at the flat picture of what was read. Check every side against your real cube. If anything is wrong, press **Scan again**.
3. If it's right, press **Yes, solve it**. The Solve page opens with your cube on the screen.
4. Pick how to solve it, press **Solve it**, and follow along on your real cube. Hold it the way the first step says.

The Scan Lab also shows **moves that make this cube from a solved one**. Do those moves on a solved cube and you get the same cube. You can copy them and type them into the Solve page on any device: press **Reset** first, then type the moves and press **Do them**.

## Following along {#solve.follow}

Once the moves are ready, the cube on the screen shows you each one:

- The layer that turns is bright, and the rest of the cube is dimmed.
- An arrow shows which way it turns. You can pick the kind of arrow in [Arrows](#settings.cube.arrows).
- **Next** does the move. **Back** undoes it. The right and left arrow keys do the same.
- **Do this step** plays the rest of the step for you.
- **Start over** takes you back to pick a different cube or way to solve.

The **Steps** list shows every part of the solve, like "Cross" or "Pair 2". Tap a step to jump to it. Each step tells you what it's for, in plain words. When a step uses a named algorithm, like "OLL 27" or "T perm", you'll see its name, so you can look it up and learn it.

The first step tells you how to hold your cube. Do your moves holding it that way, and the real cube will match the one on the screen.

## Marks on the pieces each step works on {#solve.marks}

While you follow along, the pieces a step works on get colored rings (pink, teal, purple, black), like the corner and edge of a pair, or the two corners a step swaps. The rings stay on those pieces for the whole step, so you can watch how they move. Steps that only flip pieces over (like OLL) don't get rings. You can add your own marks too: see [Marking pieces](#feature.marks).

## Your cube is remembered {#solve.remembered}

The Solve page remembers your cube on this device: after a scan, when you go to Patterns and back, or when you close the page. It also remembers where you are when following along. It only changes when you change it: **Scramble**, **Reset**, typed moves, turning it yourself, or a new scan.

## How to solve it {#settings.solve.method}

- **Beginner:** layer by layer, the way most people learn first. You build a white cross on top, flip the cube over, then finish the white layer, the middle layer, and the yellow side. It takes more moves, but each step is easy to follow.
- **2-Look CFOP:** the first speedcubing method. A cross on the bottom, four corner and edge pairs, then the last layer in four short steps. There are 16 algorithms to learn for the last layer.
- **Full CFOP:** what fast cubers use. Like 2-Look CFOP, but the last layer takes just two steps, using 78 algorithms.
- **Shortest found:** the fewest moves we can find in half a second. It's great for checking a cube, but the moves are hard to learn from. We call it "shortest found" because there could be an even shorter way.

Your choice is saved on this device.

## Cross color {#settings.solve.cross}

For CFOP, you can build the first cross on **white** (the usual way to learn), or on **any color**. With any color, SolvePath tries all six and picks the quickest. Fast cubers like to pick any color, but white is easier while you're learning.

Your choice is saved on this device.
