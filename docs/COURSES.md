# Surveyed courses

The Pines is drawn from numbers in `links.js`. The other four are real-size courses read from files.

| Course | id | First hole number | Card | Terrain |
|---|---|---|---|---|
| The Glades | `glades` | 100 | Par 71, 7,223 yd | USGS laser scan |
| Azalea Valley | `azalea` | 200 | Par 72, 7,565 yd | USGS laser scan, 2018 |
| Pacific Cliffs | `pacific` | 300 | Par 72, 6,802 yd | USGS laser scan, 2018 |
| Auld Links | `links` | 400 | Par 72, 7,313 yd | Scottish Public Sector LiDAR, phase 5 |

Hole numbers are stored in saved rounds, so add new courses at the end of `COURSES` and never reorder it.

## Where a course is registered

1. `courses-<id>/<id>.json` lists the holes, with one `.bin` file per hole beside it.
2. `COURSES` at the top of `survey.js` lists the course ids the game loads.
3. The Course Book, the course boxes and the front page fill themselves from the register. They need pictures `atlas/<id>-NN.jpg` for the holes and `atlas/<id>-cover.jpg` for the front page.
   `edits.js` lists the number of holes for each id, so that course editor saves are accepted.
4. `COURSES.csv`, three folders up, is the listing for people. The game does not read it.

A hole with no `data` shows as Coming Soon and cannot be started.

The Glades is fetched with the page. The ground of the other courses, 0.4 to 1.2 MB a hole, is fetched when a hole is opened, and the next hole of a round while the current one is played. `here(i)` says if a hole is ready, `ready(i)` fetches it. Always wait for `ready(i)` before `hole(i)` is used for more than its name, par and length.

## The files

`<id>.json`: `{id, name, par, yards, credit, series, land, bunkers, holes}`. `series` is the small line on the front page. `land` sets what is drawn outside the hole: `wild` trees, the share of `fir` among them, their `size` range in m and the height of the `hills`. `bunkers` gives the sand depth in m and the steepness of its walls, for courses with pot bunkers. Each hole:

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
| `bunkers` | Optional, on a hole or on the whole course: `{depth, slope}`, the depth in m and the rise per metre of the far face. Left out, `traps.js` chooses by size and place |
| `trees` | `[x, d, crown radius, scale, leafy 0, palm 1 or conifer 2]`, and for surveyed trees also `drawn half width, trunk radius` |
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

Keep the `.bin` as plain survey terrain. Bunkers and pond banks get their depth when the hole is loaded (`traps.js`, see UX.md).

## To add or replace a hole

Put the `.bin` in the course folder, fill in its row, then run:

```
node tools/test-survey.mjs 16 16               numbers and bot games for hole 16
node tools/test-page.cjs glades real shots 16 16    the same hole in Chrome
node tools/test-survey.mjs 1 18 links               another course by its id
node tools/test-page.cjs course real shots links 1 18    and in Chrome
```

## Limits

- Trees use the cone shape made for firs, so an oak's crown is narrower at the top than it looks.
- One-metre cells (holes 1 to 14) leave short, steep banks at some pond edges.
- Three holes play well short of the card, because the back tees are not mapped: 2 by 30 yd, 16 by 69 yd (365 against 434), 18 by 32 yd in a straight line (560 against 592). Holes 15 and 17 play 183 and 191 yd against 179 and 175. The game always shows the measured distance.
- Holes 15 to 18 come from the half-metre terrain pack through `tools/import-pack.mjs`. `tools/test-pack.mjs` checks their lies, cup slope and putts.

## Azalea Valley, Pacific Cliffs and Auld Links

Each hole is a half-metre grid cut from the laser scan, turned so the tee is at 0, 0. Mapped outlines give the tees, fairways, greens, sand, water and boundaries. Trees and bushes are the high points of the same scan, with their measured height. Greens and fairways are smoothed lightly to remove scan noise. The cup sits on the flattest part near the middle of each green, and a few cups are eased where the scan is steeper than 2.6%.

- Pars and yards come from the published cards. The game always shows the measured straight distance to the pin, so a hole that bends reads shorter than its card.
- **Estimated back tees.** Twelve holes used to play short because their longest tee was not mapped or was not the one in use. They now start from a level 8 by 10 m tee placed on the scanned ground behind the old one. A script picked each spot: the distance the card asks for, flat, open ground, clear of water, sand, roads, buildings and other greens. Trees on the tee and in the first metres of the drive are cleared. These spots are estimates, not survey data.

| Hole | Card | Along the hole before | Now | Spot |
|---|---|---|---|---|
| Azalea Valley 1 | 445 | 438 | 445 | back of the mapped tee |
| Azalea Valley 2 | 585 | 569 | 585 | behind the tee, a gap cleared in the trees |
| Pacific Cliffs 9 | 483 | 466 | 486 | across the road behind the tee |
| Pacific Cliffs 12 | 202 | 176 | 202 | on a smaller mapped tee behind |
| Pacific Cliffs 17 | 182 | 167 | 179 | back corner of the mapped tee |
| Pacific Cliffs 18 | 541 | 526 | 543 | back of the mapped tee, on the point |
| Auld Links 1 | 375 | 354 | 365 | back of the mapped tee; a building stands behind it |
| Auld Links 4 | 480 | 473 | 477 | back of the mapped tee |
| Auld Links 8 | 187 | 181 | 184 | back of the mapped tee |
| Auld Links 10 | 386 | 355 | 390 | on a mapped tee further back |
| Auld Links 11 | 174 | 156 | 171 | back edge of the mapped tee |
| Auld Links 13 | 465 | 457 | 473 | across the path behind the tee |

- The back tee of Auld Links 14 is not mapped either. It was placed by hand and plays 605 yd straight, 616 along the hole, against 614.
- The scans show the ground on the day they were flown. Later changes to the real courses are not in them.
- Winds are chosen for play. Names are the game's own. Keep real club names out of the game and its files.
- The Blender scenes behind the Course Book pictures use the same scan for the whole property.

Terrain: USGS (The Glades, Azalea Valley, Pacific Cliffs). Auld Links: Scottish Public Sector LiDAR, Crown copyright, Open Government Licence v3.0. Outlines: © OpenStreetMap contributors (ODbL). The Course Book shows the credit of each course. Keep it there, the licences ask for it.
