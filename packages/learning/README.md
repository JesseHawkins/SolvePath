# @solvepath/learning

The Learning Center's engine (spec 5.7, PLAN.md 8). Pure TypeScript, no DOM.

- `courses.ts`: courses and lessons (which stages, algorithms, drill, and trainer each uses).
- `drills.ts`: stage drills, made from solved with a scramble and the method's own moves.
- `cases.ts`, `trainers.ts`: case trainer cubes (OLL, PLL) and their sets.
- `setup.ts`: setup moves for any cube (a two-phase solution, reversed, colors kept).
- `leitner.ts`: Leitner boxes for spaced repetition.
- `quiz.ts`: "Next move?" questions.
- `coach.ts` with `data/coach-rules.json`: the Coach's plain rules.
