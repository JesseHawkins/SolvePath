# Timer {#guide.timer}

## Timer {#feature.timer}

The timer times your solves, like the timers at cube competitions. Open **Timer** at the top of the page. Your times are saved on this device only.

## Starting and stopping {#timer.start-stop}

1. Mix up your cube with the scramble shown.
2. Put your fingers on the space bar (or touch and hold the big time on a phone or tablet). The time turns red.
3. Keep holding until it turns green. Then let go and start solving. The clock starts when you let go.
4. Press any key (or tap the screen) to stop.

Holding first means the timer never starts by accident. You can change how long to hold in [Hold time](#settings.timer.hold). Press Escape to give up before you start.

## Scrambles {#timer.scrambles}

A scramble is the list of moves that mixes up your cube. Hold your cube with white on top and green facing you, then do the moves. The pictures show how your cube should look when you're done, as a cube and laid flat.

**New scramble** makes a different one. Random scrambles come from cubing.js, the same kind used at competitions. For beginners there are easy 8-move scrambles: see [Scrambles](#settings.timer.scramble).

## Penalties {#timer.penalties}

After a solve, you can mark it:

- **OK:** a normal solve.
- **+2:** adds 2 seconds, for example if the cube was one turn away from solved when you stopped.
- **DNF** ("did not finish"): the solve doesn't count, for example if the cube wasn't solved.

You can change a penalty later: tap the solve in the list. **Delete** removes a solve; press **Undo** right after if you didn't mean to.

## Stats {#timer.stats}

- **Single:** one solve. "Best" is your fastest.
- **Mean of 3:** the average of your last 3 solves. A DNF makes it a DNF.
- **Average of 5:** your last 5 solves without the fastest and the slowest, then averaged. This is how competitions rank people. One DNF counts as the slowest and is dropped; two DNFs make the average a DNF.
- **Average of 12, 50, 100, 1000:** the same idea with more solves. We drop 5% from each end (rounded up), like csTimer: 1 from each end for 12, 3 for 50, 5 for 100, and 50 for 1000.
- **Mean:** the average of all your finished solves in the session.
- **Spread:** how much your times change from solve to solve (the standard deviation). Smaller means steadier.
- **Personal bests:** each time you beat your best single in the session.

Singles are shown to the hundredth of a second, cut off. Averages are rounded to the nearest hundredth.

## Chart {#timer.chart}

The chart shows every solve in the session (dots), with your average of 5 and average of 12 as lines. Lower is faster. DNFs leave a gap.

## Sessions {#timer.sessions}

A session is a group of solves, like "Practice 1" or "Weekend 2". Pick one under **Session**, and new solves go there. **New session** adds one: pick its name from the list, and it gets a number. **Delete this session** removes it and its solves. To move a solve to another session, tap it in the list and choose **Move to session**.

## Split times {#timer.phases}

Split times time each part of your solve. Turn them on in [Split times](#settings.timer.phases). While the timer runs, press any key or tap at the end of each part; the last press stops the timer. Tap a solve in the list to see its parts.

## Save and load {#timer.import-export}

Your times stay on this device. **Save my times to a file** saves everything to a file, to keep a copy or to move to another device. **Load times from a file** reads a file saved here, or an export from csTimer (3x3 sessions only). Solves already here aren't added twice. Comments and session names from csTimer aren't kept; loaded sessions are called "Imported".

## Hold time {#settings.timer.hold}

How long to hold before the time turns green and you can start: no hold, 0.3 seconds (the usual), 0.5 seconds, or 1 second.

## 15 seconds to look first {#settings.timer.inspection}

Competitions give you 15 seconds to look at the cube before solving. Turn this on to practice that. Press the space bar (or tap) once to start looking, then hold and let go as usual to start solving. Starting after 15 seconds adds 2 seconds (+2). After 17 seconds the solve is a DNF.

## Beeps {#settings.timer.sounds}

With 15 seconds to look turned on, the timer beeps once at 8 seconds and twice at 12 seconds, and shows the time on screen, like a competition judge calling it out.

## Split times setting {#settings.timer.phases}

Off, 2 parts (first two layers, then the last layer), or 4 parts (cross, first two layers, OLL, PLL). See [Split times](#timer.phases).

## How you solve {#settings.timer.method}

Pick the way you solve (Beginner, 2-Look CFOP, CFOP, Roux, ZZ, or something else). Each solve remembers it, so later you can see how each way is going.

## Scrambles setting {#settings.timer.scramble}

**Random** scrambles mix the cube fully, like at competitions. **Easy** scrambles are just 8 moves: a good start when you're learning.

## Focus mode {#settings.timer.focus}

With focus mode on, the screen shows only the time while you solve. Everything else comes back when you stop.
