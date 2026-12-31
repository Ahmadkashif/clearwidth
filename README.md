# Clearwidth

![Clearwidth](brand/logo.svg)

Clearwidth helps a small town write its own ADA transition plan. Staff walk each building with a phone and a tape measure. Clearwidth asks one question at a time, checks the answer against the federal Standards, and turns what is wrong into a plan with fixes, costs, years and a named official.

![The home page. A visitor lifts a ramp and sees when it gets too steep](docs/screenshots/home.png)

It covers 17 kinds of stop, from parking to play areas, with 118 questions. It does not cover pools, showers, housing, jails, street crossings or state building codes.

## Run it

With Docker:

```sh
docker compose up --build
```

Or with Node 24 or newer:

```sh
npm ci
npm run dev
```

Then open http://127.0.0.1:5224. "Try the sample town" needs no account and no settings. `npm run seed` makes an account with the sample town in it and prints the password. Settings are in `.env.example`. All are optional on your own computer.

## What it does

| | |
|---|---|
| ![One question on a phone](docs/screenshots/phone.png) | **Walk.** One question at a time, with how to measure it. Type 29 1/2 or 2' 5". Slopes by level, by rise and run, or with the phone itself. Answers and photos wait in the phone when there is no signal |
| ![Barriers](docs/screenshots/barriers.png) | **Decide.** Each barrier has a usual fix and a planning price with its source. Change the fix, size, price or year, or handle it another way |
| ![The plan](docs/screenshots/plan.png) | **Plan.** The yearly budget sets the years. The page lists what the rule asks for and what is still missing. The public reads the draft and comments from one link |
| ![A page of the PDF](docs/screenshots/output.png) | **Adopt.** A named official adopts it. That copy never changes. Download a tagged PDF and an Excel work list |

## How it decides

1. **Is it a barrier?** Each question has a limit, a section and a link (`src/engine/checks.ts`). A length or slope is compared with it. Some limits have an exception, and then it asks.
2. **Is it protected?** Something that met the 1991 Standards and was not changed on or after March 15, 2012 may stay. If the date would decide it, a person is asked.
3. **Was the tool good enough?** One phone reading can be off by more than a degree. Two readings, turned end for end, cancel most of that. If the result is still too near the limit, the answer is "measure again", never pass or fail.
4. **When?** How often the place is used times how much the barrier hurts. The most important work comes first, and the plan saves up for large jobs.

No outside service and no AI model is called. The same answers always give the same plan.

## How well it works

Compared with a consultant's published survey of real town buildings in Eastham, Massachusetts. Five places with 149 findings were put aside and scored once.

| On the five places put aside | Clearwidth | The simple way |
|---|---|---|
| Findings our questions ask about | **116 of 149 (78%)** | 15 (10%), with a ten-question list |
| We also call it a barrier, where the survey gives a number | 40 of 40 | not tested |
| Average cost error for one place | **56%** | **32%**, with one flat average for every finding |

**The cost estimates did worse than a flat average.** The size of a job decides its cost. Enter real sizes and local quotes. It is one town, and we turned the findings into answers ourselves. The rest is in `eval/RESULTS.md`.

## Limits

- The slope reading was tested with made-up sensor values, not on a real phone.
- Without a signal, the page has to be open already. If you close it, answers stay in the phone and are sent when you open the place again with a signal.
- Planning prices are from 2008 to 2024 and from four places.
- It is not legal advice, an inspection or a certificate. The town decides what goes in its plan.

## Tests

```sh
npm test                                  # engine, API, one town can't see another's data
npm run typecheck
npx playwright install chromium           # once
npm run test:e2e                          # the full journey, laptop and 360 px phone, with axe
node eval/score.ts eval/dev.json eval/unseen.json
```

To use an installed Chrome instead: `PW_CHANNEL=chrome npm run test:e2e`.

## Backup and restore

Everything lives in one folder, `DATA_DIR` (`./data`, or the `data` volume in Docker): the database, photos and the sign-in secret.

- **Back up:** `npm run backup` writes a dated copy to `backups/` while the product runs. Keep copies on another machine.
- **Restore:** stop the product, move everything out of `DATA_DIR`, put the copied files in, and start it. Newer database changes are applied at start.

## Payments and email

Both are off until you add keys. Without Stripe keys the product offers a free trial and takes no money. Without SMTP, messages wait in an outbox: `npm run outbox`.

## Where things are

| | |
|---|---|
| `src/engine/` | Questions, limits, verdicts, fixes, prices, schedule. No web code |
| `src/product/` | Places, answers, plans, PDF, Excel, the sample town |
| `src/app/`, `src/client/` | Website, signed-in screens, API |
| `src/server/` | Accounts, workspaces, files, billing, email |
| `eval/` | The comparison with a consultant's survey |
| `brand/`, `docs/` | Logo and brand page, market page, screenshots |

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
