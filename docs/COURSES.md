# Surveyed courses

The Pines is drawn from numbers in `links.js`. The Glades is a real-size course read from files.

## Where a course is registered

1. `courses-<id>/<id>.json` lists the holes, with one `.bin` file per hole beside it.
2. `COURSES` at the top of `survey.js` lists the course ids the game loads.
3. `book.js` holds the Course Book pages, with pictures in `atlas/<id>-NN.jpg`.
4. `COURSES.csv`, three folders up, is the listing for people. The game does not read it.

A hole with no `data` shows as Coming Soon and cannot be started.

## The files

`<id>.json`: `{id, name, par, yards, credit, holes}`. Each hole:

| Field | Meaning |
|---|---|
| `hole`, `par`, `yards`, `name` | Card |
| `data` | The `.bin` file |
| `cell` | Grid step in metres. Left out means 1. Holes 15 to 18 use 0.5 |
| `cols`, `rows`, `x0`, `d0` | Grid size, and the position of its first cell |
| `min`, `max` | Heights in m at 0 and 65535 |
| `tee`, `water` | Tee and water height in m. Without `water`, water cells use their own height |
| `pin` | `[x, d]` in m |
| `path` | Playing line, `[x, d]` points with `d` rising |
| `wind` | `[x, d]` in m/s. Chosen for play, not measured |
| `trees` | `[x, d, crown radius, scale, palm 1 or oak 0]`, and for surveyed trees also `drawn half width, trunk radius` |
| `path` | Playing line `[x, d]` from tee to pin. The caddie follows it round a bend |

`.bin`: a grid of `cell` metres. First `cols * rows` heights as 16-bit little-endian, then `cols * rows` zone bytes. The first row is the tee end.
The tee is at 0, 0. x is right and d runs toward the green.

| Zone | Plays as |
|---|---|
| 1 | Tee, fairway on other holes' tees |
| 2, 32 | Fairway |
| 21, 22, 25, 31 | Rough. 25 is the penalty strip beside water, played as it lies |
| 23, 24 | Sand, water |
| 33, 34 | Green, fairway on other holes' greens |

The flag needs a slope under about 3%. A ball cannot stop on more than about 7.5% at normal green speed.

## To add or replace a hole

Put the `.bin` in the course folder, fill in its row, then run:

```
node tools/test-survey.mjs 16 16               numbers and bot games for hole 16
node tools/test-page.cjs glades real shots 16 16    the same hole in Chrome
```

## Limits

- Trees use the cone shape made for firs, so an oak's crown is narrower at the top than it looks.
- One-metre cells (holes 1 to 14) leave short, steep banks at some pond edges.
- Three holes play well short of the card, because the back tees are not mapped: 2 by 30 yd, 16 by 69 yd (365 against 434), 18 by 32 yd in a straight line (560 against 592). Holes 15 and 17 play 183 and 191 yd against 179 and 175. The game always shows the measured distance.
- Holes 15 to 18 come from the half-metre terrain pack through `tools/import-pack.mjs`. `tools/test-pack.mjs` checks their lies, cup slope and putts.

Terrain: USGS. Outlines: © OpenStreetMap contributors (ODbL). The Course Book shows this credit.
