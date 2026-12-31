# Status

Clearwidth, first version. Checked December 31, 2026. Port 5224.

## Acceptance criteria

| # | Criterion (full text in `docs/PRODUCT.md`) | State | Proof |
|---|---|---|---|
| 1 | A pasted list becomes places with the right starting stops, for every kind of place | Met | `tests/unit`, API tests, browser test |
| 2 | Every check shows its limit, section, link and how to measure | Met | Unit test over all 118 questions |
| 3 | Every check gives a sensible verdict for an ordinary good and an ordinary bad value | Met | Unit test over all 118 questions. A browser test walks all 17 kinds of stop to the end |
| 4 | A phone slope needs two passes, and a value too near the limit is "measure again" | Met | Unit tests, and a browser test with made-up sensor values. **Not tried on a real phone** |
| 5 | Protected by the 1991 Standards, or the date is asked for | Met | Unit tests, API test. 13 questions ask one thing more, because the 1991 rule allowed them only in some cases. Each is tested as built before, built after and date unknown |
| 6 | Every price has a source and year, can be changed, and no price is never free | Met | Unit tests, API test |
| 7 | The schedule never spends more than was saved, most needed first | Met | Unit test on 500 random plans |
| 8 | What the rule asks for is listed. Only a named official adopts, and that copy never changes | Met | API test, browser test |
| 9 | Tagged PDF with real text, and a spreadsheet that adds up | Met | API tests read the words and the numbers. No independent PDF/UA checker was run |
| 10 | Answers and photos without a signal are kept and sent once | Met | Browser test switches the network off. API test sends twice |
| 11 | A public link opens one draft. No town sees another's | Met | `tests/api/isolation.test.ts`, API tests |
| 12 | Measured against a consultant's survey, part of it unseen | **Met in part** | 78% of findings covered against 10%. 40 of 40 verdicts agree. **Cost estimates lost to a flat average: 56% error against 32%** |
| 13 | The journey at 360 px and on a laptop, no serious axe findings | Met | Browser tests, axe on every page. Not tried with a screen reader |

## Measured

From a clean copy on December 31, 2026:

- Unit and API tests: 433 passed on January 1, 2027. Type check clean. `npm audit`: 0 known problems.
- Browser tests, laptop and 360 px phone: 22 of 22 passed. The page width is compared with the size asked for.
- `docker compose up --build`: builds, starts, answers the health check and serves the home page.
- Lighthouse: performance 94 or 95 and accessibility 99 or 100 on the home, pricing and method pages. The home page weighs 234 KB.
- Comparison with a consultant's survey: `eval/RESULTS.md`.
- The app sends no usage data to the makers of its web framework or payment library (`tests/api/usage-data.test.ts`).

## Not done, and limits

- **Costs.** Use local quotes. The product says so beside each price.
- **One town.** The comparison uses one published survey, and we turned its findings into answers ourselves.
- **No signal.** The page must be open before the signal goes. Opening the product without a signal does not work.
- **Paying.** Card payment only, and only once keys are added. Many towns pay by invoice or purchase order, and there is no such flow yet.
- **Not covered.** Pools, showers, housing, holding cells, street crossings, and state building codes, which can be stricter.
- **Legal pages.** The privacy and terms pages are drafts and need a lawyer.
- **Rules.** The federal Standards were read on the date in the product. Someone must check them for changes.
