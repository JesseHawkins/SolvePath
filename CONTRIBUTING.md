# Contributing

Thanks for looking. This is a small project with strict habits. They are short.

## Set up

```sh
nvm use                     # Node 24, from .nvmrc
npm ci                      # exact versions from the lockfile
npx playwright install chromium
npm run dev                 # http://localhost:5173
```

## Before you open a PR

```sh
npm run ci                  # lint, format, types, unit tests, guide check, license check, build
npm run test:e2e            # browser tests, if you touched the UI
```

CI runs the same checks, plus the vision report, coverage, the Docker stack, CodeQL and a secret scan.

## Rules that are not negotiable

1. **Never invent a cube algorithm.** Every algorithm and pattern needs a source URL and a test that applies it to the cube model. See `packages/algs`.
2. **Every cube state comes from solved by legal moves.** Never edit stickers.
3. **Free and open source only.** No paid services, API keys, ads, analytics or trackers. New dependencies must pass `npm run check:licenses`. Pin exact versions.
4. **Ask before collecting any personal data** or changing the privacy model.
5. **UI text** goes in `apps/web/src/i18n/en.ts`. Every feature needs a Guide entry (`npm run check:guide`). Write for a 10-year-old. No em dashes.
6. **Colors** come from theme tokens only.
7. Never put the name of a puzzle cube brand in the app name, logo or domain.

The full list, with the conventions behind each, is in [`CLAUDE.md`](CLAUDE.md). It is written for people and for AI assistants alike.

## Working with an AI assistant

Welcome. [`docs/ai-workflow.md`](docs/ai-workflow.md) shows how this repo was built that way. Point your assistant at `CLAUDE.md` first. You are responsible for what you submit, whoever typed it.

## Commits and PRs

- Short, active sentences. One fact per line.
- One topic per PR. Link the issue.
- Update `docs/milestones/` and `docs/LESSONS.md` when the change is milestone-sized.
