# Measured results, December 31, 2026

**What we compared with.** A consultant's published survey of nine public places in [Eastham, Massachusetts](https://www.eastham-ma.gov/DocumentCenter/View/1570), 2022: 224 findings, each place with its cost. We turned each finding into one of our questions, with the consultant's measurement where there was one. If none of our questions asks about it, it counts as missed.

**The split.** Four places, 75 findings, were used while building. Five places, 149 findings, were left unread while building. The engine and the scoring script were fixed first, then the five places were encoded and scored once.

**The simple ways.** Ten questions that people think of first, chosen before the five places were read. And one flat average cost for every finding, worked out from the first four places ($895 each).

| | Built with (4 places) | **Put aside (5 places)** |
|---|---|---|
| Findings our questions ask about | 70 of 75 (93%) | **116 of 149 (78%)** |
| Findings the ten questions ask about | 3 of 75 (4%) | 15 of 149 (10%) |
| We also call it a barrier, where the survey gives a number | 38 of 38 | **40 of 40** |
| Average cost error for one place, ours | 50% | **56%** |
| Average cost error for one place, flat average | 50% | **32%** |
| Total cost, survey | $67,150 | $183,950 |
| Total cost, ours | $66,245 | $133,055 |
| Total cost, flat average | $67,150 | $133,405 |
| Would stay as protected if nothing changed since March 15, 2012 | 4 to 12 | 3 to 11 |

**The costs did not beat the simple way.** The size of a job decides its cost, and the survey text often gives none. The product marks each size it guessed, and asks for a local quote.

## What weakens this test

- One town and one consultant.
- We did the encoding ourselves, from the consultant's words.
- A survey lists only what is wrong. This can't show how often we would call something a barrier that the consultant would not.
- Some of our planning prices come from the same plan. That should help our cost score. It still lost.
- Two faults that stopped the script or priced a stepped entrance three times were fixed with the first four places, before the five were scored.

## After scoring

We added seven questions for gaps the five places showed: worn paint, a step at the foot of a ramp, latch side space, headroom, things that stick out in a restroom, where the side bar starts, and floor space at a lift control. Running the script now gives the same numbers, because the encoding was not changed. We do not claim a higher share. A new survey is needed to measure them.

We then checked the older limits against the 1991 text again. Some things it allowed only in certain cases, such as a stall of a certain width. The product now asks which case it is. The survey does not give those facts, so the last row of the table is a range. When we first scored, it said 6 and 5. No other number changed.

Several other misses were Massachusetts rules that are stricter than the federal ones, such as rounded handrail ends and marked step edges.

## Repeat it

```sh
node eval/score.ts eval/dev.json eval/unseen.json
```
