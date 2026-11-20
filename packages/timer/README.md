# @solvepath/timer

The speedcubing timer state machine, inspection, penalties, averages, stats, and phase splits. No DOM.

- `machine.ts`: the timer as a state machine (hold, inspection, phases, penalties).
- `stats.ts`: single, mo3, ao5 to ao1000 (WCA for ao5, csTimer's 5% trim above), mean, deviation, bests.
- `format.ts`: showing times.
- `cstimer.ts`: reading csTimer's export file.
