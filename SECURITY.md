# Security

## Report a problem

Please report privately. Use GitHub's
[private vulnerability reporting](https://github.com/JesseHawkins/SolvePath/security/advisories/new).
Do not open a public issue for a security problem.

You will get a first answer within a few days. This is a one-person project, so please be patient.

## What is in scope

The app is a static website that runs in your browser. The parts that matter:

| Area              | What we promise                                                                                                                                                                      | How it is enforced                                                                                                                                                                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Camera            | Video is never recorded, saved or uploaded. Each frame is read once, inside the device, then dropped.                                                                                | The code path has no upload. In the Docker deploy, the Caddy `Content-Security-Policy` sets `connect-src 'self'`, so a page script cannot send frames elsewhere. `Permissions-Policy` limits camera use to the site itself. A static host needs [the same headers](deploy/README.md) set by hand. |
| Microphone        | The UV look can listen to the microphone or to sound you share, only after you press a button. The app measures how loud it is on the device. It never records, saves or uploads it. | Listening stops when you press Stop, pick another look or leave the page. The same `Content-Security-Policy` applies.                                                                                                                                                                             |
| Personal data     | There are no accounts yet, and the app asks for none. No ads, no analytics, no trackers.                                                                                             | Nothing is collected. Ground rule 4 and 5 in `CLAUDE.md` forbid it, and a change needs the owner's say.                                                                                                                                                                                           |
| Stored data       | Solves and progress (IndexedDB), and settings and cube colors (localStorage), stay in this browser.                                                                                  | Imports are checked field by field and never bring in free text.                                                                                                                                                                                                                                  |
| Dependencies      | Free and open source only, exact versions.                                                                                                                                           | `npm run check:licenses` on every PR. Lockfile and GitHub Actions pinned by commit SHA. Docker images pinned by digest. Dependabot opens weekly update PRs.                                                                                                                                       |
| Secrets           | None in the repo.                                                                                                                                                                    | gitleaks scans the full git history in CI. `deploy/.env` is git-ignored. `.env.example` holds no real value.                                                                                                                                                                                      |
| Server (optional) | The PocketBase admin page is never public.                                                                                                                                           | Caddy returns 404 for `/_/`. CI checks it. The admin landing page needs a password.                                                                                                                                                                                                               |

## Out of scope

- The optional full-mode stack is a scaffold for now. Accounts arrive in a later milestone, and this file will grow a threat model then.
- Problems in a dependency itself: report them to that project. Tell us too, so we can update.

## Checks that run on every change

- CodeQL with the `security-extended` query set.
- gitleaks over the whole history.
- The real Caddy stack: a script checks the routes and the security headers, then browser tests run through it.

Dependabot opens update PRs every week. `npm audit` is part of the monthly review in [`docs/UPGRADES.md`](docs/UPGRADES.md).
