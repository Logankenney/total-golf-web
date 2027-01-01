# Total Golf ball physics

`physics-real.js` is the Real model and the default. `links.arcade.js` is the original 0.5.0 model, unchanged. It no longer carries its own copy of the course tables, which nothing used; holes come from `links.js`.
Classic mode (`classic.html`, `fp.js`) has its own ball physics, which was not changed.
Field names and signatures are in PHYSICS-API.md. The swing is in UX.md.

## Switch back to Arcade

In the game: **Settings**, set Physics to **Arcade**, then **Save**.

To remove the whole change, look at the first commit, "Total Golf 0.5.0 as received" (`git log --oneline`). It holds every file as it arrived.

## The model

1. **Delivery.** The three-click swing gives power, face angle and strike quality. Those give ball speed, launch, direction, spin and spin axis. Start direction is mostly the face (85% driver, 75% other clubs) and the rest is the path.
2. **Lie.** Fairway, rough and sand take ball speed and spin away. Rough varies from shot to shot.
3. **Flight.** Gravity, drag and spin lift, solved 240 times a second with a fourth-order Runge-Kutta step. Air density comes from temperature, altitude and humidity. Wind grows with height and gusts.
4. **Bounce.** A rigid bounce off turf that tilts back under the ball (Penner's idea), with friction, spin change, and a loss for digging in.
5. **Roll.** The ball skids until it grips, then rolls and slows at the green's Stimp speed. Slope acts throughout.
6. **Hole.** Real size. A putt drops only if it is slow enough for how far off centre it is.

The aim guide, club distances and map show the *assumed* shot: clean lie, flat ground, still air, no variation. The caddie allows for the average wind and slope, and its reads carry a normal human error. Neither shows the real result in advance.

## Fit to tour data

`node tools/fit-aero.mjs` prints this table. The fit used the PGA rows, a few measured coefficients and the altitude rule. The LPGA rows are a check on data the fit never saw.

```
{"S":[0.05,0.12,0.2,0.3,0.45,0.7],"cd":[0.1682,0.2629,0.2778,0.3227,0.3325,0.344],"cl":[0.1423,0.1796,0.2677,0.3155,0.3137,0.3429],"rise":0.1552,"re":70400,"width":25190,"decay":0.00002}

PGA Tour (fitted)
| Club | Carry pub | model | error | Height pub | model | Land pub | model |
|---|---|---|---|---|---|---|---|
| Driver | 282 | 279.6 | -0.9% | 35 | 34.5 | 39 | 38.9 |
| 3-wood | 249 | 251.0 | 0.8% | 32 | 31.2 | 44 | 41.7 |
| 5-wood | 236 | 237.9 | 0.8% | 33 | 34.7 | 48 | 46.6 |
| Hybrid | 231 | 225.0 | -2.6% | 31 | 33.9 | 49 | 47.0 |
| 3 Iron | 218 | 219.6 | 0.7% | 30 | 31.1 | 48 | 45.1 |
| 4 Iron | 209 | 208.9 | -0.0% | 31 | 31.2 | 49 | 46.1 |
| 5 Iron | 199 | 197.6 | -0.7% | 33 | 31.7 | 50 | 47.2 |
| 6 Iron | 188 | 185.3 | -1.5% | 32 | 33.1 | 50 | 48.8 |
| 7 Iron | 176 | 172.2 | -2.2% | 34 | 32.4 | 51 | 49.0 |
| 8 Iron | 164 | 163.5 | -0.3% | 33 | 31.8 | 51 | 49.2 |
| 9 Iron | 152 | 153.1 | 0.7% | 32 | 31.3 | 52 | 49.7 |
| PW | 142 | 138.8 | -2.2% | 32 | 31.4 | 52 | 50.9 |
12 of 12 clubs inside 3% carry, 3 yd height, 3 deg landing

LPGA Tour (not used in the fit)
| Club | Carry pub | model | error | Height pub | model | Land pub | model |
|---|---|---|---|---|---|---|---|
| Driver | 223 | 222.0 | -0.4% | 26 | 25.0 | 36 | 34.1 |
| 3-wood * | 200 | 199.8 | -0.1% | 25 | 19.3 | 38 | 29.6 |
| 5-wood | 189 | 194.3 | 2.8% | 25 | 27.3 | 43 | 43.3 |
| Hybrid * | 178 | 184.5 | 3.7% | 25 | 28.3 | 45 | 45.0 |
| 4 Iron | 175 | 170.5 | -2.6% | 25 | 24.5 | 43 | 42.6 |
| 5 Iron | 166 | 161.2 | -2.9% | 25 | 23.6 | 45 | 42.6 |
| 6 Iron | 155 | 153.6 | -0.9% | 25 | 25.5 | 46 | 45.0 |
| 7 Iron | 143 | 144.4 | 1.0% | 26 | 25.1 | 47 | 45.4 |
| 8 Iron * | 133 | 137.2 | 3.1% | 27 | 25.8 | 47 | 46.7 |
| 9 Iron | 123 | 124.6 | 1.3% | 27 | 24.9 | 48 | 47.3 |
| PW * | 111 | 111.6 | 0.5% | 27 | 22.7 | 48 | 46.9 |
7 of 11 clubs inside 3% carry, 3 yd height, 3 deg landing

Measured balls
| Source | Reynolds | Spin ratio | Cd measured | model | Cl measured | model |
|---|---|---|---|---|---|---|
| US6186002 test ball | 81000 | 0.098 | 0.2225 | 0.236 | 0.145 | 0.168 |
| US6186002 test ball | 81000 | 0.218 | 0.308 | 0.289 | 0.281 | 0.276 |
| US6916255 Pro V1 and Pinnacle Gold | 70000 | 0.188 | 0.275 | 0.357 | 0.2125 | 0.254 |
| US6916255 Pro V1 and Pinnacle Gold | 180000 | 0.11 | 0.226 | 0.249 | 0.163 | 0.174 |
```

Targets were carry within 3%, height within 3 yd and landing angle within 3 degrees. All 12 PGA rows meet them. 7 of 11 LPGA rows do.

Every club in the bag, game against published, is in `club-numbers.csv`. `node tools/club-table.mjs` writes it. Launch and spin are inputs taken from the published table, so only height, landing angle and carry are tests of the model. Gap, sand and lob wedge have no published row.

The flag, trees, grass, water and rain move with `windAt`, the same wind that moves the ball.

## Constants and sources

"Estimate" means my judgement or a value from the work brief, with no measurement behind it that I could read.

| Constant | Value | Source |
|---|---|---|
| Ball mass, radius | 45.93 g, 21.35 mm | Rules of Golf limits |
| Air density, viscosity | standard atmosphere, Magnus vapour formula, Sutherland's law | textbook formulas |
| Drag and lift form | quadratic in spin ratio | USGA patent [1] |
| Drag and lift numbers (`AERO`) | in `physics-real.js` | **fitted** to TrackMan 2023 PGA Tour averages [2] |
| Drag rise at low speed | 0.16, centred on Re 70,400, 25,000 wide | a dimpled ball has such a rise [3]; size and place **fitted**, see Altitude |
| Spin decay | 0.00002 × speed / radius | constant from [1]; the text I could read was garbled, so the exact form is unconfirmed |
| Stock delivery, driver to PW | `STOCK` | TrackMan 2023 PGA Tour averages [2] |
| Stock delivery, GW, SW, LW | `STOCK` | **estimate**, continued from the table |
| Slower-player launch | `SLOW` | TrackMan 2023 LPGA Tour averages [2]; wedges past PW are an **estimate** |
| Player level driver speed | 115, 106, 93.4 mph | [2]; 106 from secondary write-ups; 93.4 from [4] |
| Face share of start direction | 85% driver, 75% others | **estimate** from the brief |
| Face turn at full early or late | 4.2° driver, 4.8° others | **estimate**, chosen for play |
| Off-centre speed loss | up to 13% | **estimate** |
| Fade, draw, high, low, backspin | `SHAPES`, `FLIGHTS` | **estimate** |
| Lie effects | `lieEffect` | **estimate** |
| Bounce restitution | .510 − .0375v + .000903v² | brief, credited to Penner. I could confirm only the end values, not the formula |
| Turf tilt, friction, floor, digging in | `SURFACE` green, fairway, tee | **fitted** to a published fit of bounces on natural turf [5], typical error 0.7 m/s |
| Rough and sand bounce | `SURFACE` | **estimate** |
| Skidding friction | .4 to .8 | **estimate** |
| Fairway, rough, sand roll | 1.15, 3.4, 7.5 m/s² | **estimate** |
| Sand on a steep face | rolling resistance falls to 20% between a slope of .28 and .48, so the ball trickles to the floor (`FACE`) | **estimate**, near the angle at which dry sand slides |
| Green roll | Stimp speed, 1.83 m/s release | [6] |
| Hole radius | 54 mm | Rules of Golf |
| Capture speed | 1.63 × (1 − (offset / radius)²) m/s | Holmes 1991 and Penner, as quoted in [7]. I did not read the originals |
| Lip-out turn and speed loss | `cup()` | **estimate** |
| Wind height rule | power .15, quoted at 10 m | common engineering value, **estimate** for this course |
| Gusts | .15 normal, .42 gusty | **estimate** |
| Rain | less grip, bounce and spin, slower roll | **estimate** |
| Full putt | 7.2 m/s | **estimate**, chosen for play |
| Caddie error | see `caddie` in `links.js` | **estimate** |
| Cold ball | .05% ball speed per °C below 25 °C | Fitted so that air and ball together cost 2 yd per 10 °F at 150 mph ball speed, the TrackMan test result [8]. No gain above 25 °C: baked balls were slower [9] |
| Driver face curve | 2° per 10 mm | TrackMan [10] |
| Gear effect | 1.26° of axis per mm, woods | **estimate**, set so a 10 mm miss returns to the line at Tour speed. No published figure found |
| Strike position | 12 mm at the largest miss | **estimate** |
| Flagstick bounce | .45 | **estimate**. Published tests only say it is low [11] |
| Firm and soft ground | bounce ±22%, roll ∓25%, plough ∓40% | **estimate** |

1. USGA patent US 6,186,002: https://patents.google.com/patent/US6186002
2. TrackMan 2023 tour averages: https://www.trackman.com/blog/introducing-updated-tour-averages
3. Lyu et al. 2018: https://www.mdpi.com/2504-3900/2/6/238/html
4. Amateur driver speed: https://golf.com/instruction/how-fast-swing-driver-based-handicap/
5. Biber et al., golf ball bounce: https://arxiv.org/html/2302.02758
6. Park 2017, putting: https://koreascience.kr/article/JAKO201708160567431.pdf
7. Capture formula: https://link.springer.com/article/10.1007/s00180-024-01555-5
8. Cold weather distance: https://www.golfdigest.com/story/cold-facts-about-golf-balls
9. Heated ball test: https://golfmonthly.com/features/how-does-temperature-affect-golf-ball-performance
10. TrackMan club data: https://www.trackman.com/blog/golf/club-data-definitions
11. Flagstick tests: https://www.golfdigest.com/story/putting-with-the-flagstick-in-could-be-a-mistake-new-golf-digest-study-from-cal-poly-professor-shows
12. Range measurements of a test ball: https://patents.google.com/patent/US6186002B1/en
13. Averages for named balls at Reynolds 70,000 and 180,000: https://patents.google.com/patent/US6916255B2/en
14. Altitude rule: https://mygolfspy.com/news-opinion/instruction/golf-distance-chart-for-altitude-how-to-adjust-your-yardages/
15. Other altitude figures: https://golf.com/instruction/heat-altitude-affect-golf-ball-distance/

Sources 8 to 11, 14 and 15 were read as search summaries. The tables in 12 and 13 were read through a page summary, not checked against the patent drawings.

## Spin, shape and slope

The swing changes only how the club meets the ball. The flight then follows from the same model.
All numbers in this table are estimates chosen for sensible shots, not published values.

| Input | Change at full setting |
|---|---|
| Curve | Face 0.5 deg, path -5.5 deg, scaled down for long clubs |
| High or low | Loft 4 deg, attack 1 deg |
| Topspin | Loft -3.5 deg, attack +2 deg |
| Backspin | Loft +2.5 deg, attack -2.5 deg |
| Super backspin | Loft +4.5 deg, attack -5 deg |

"Topspin" means less backspin. No normal iron shot leaves with true topspin.
A side slope aims the loft downhill: `atan(tan(loft) * slope)`. An uphill lie adds the slope to the launch, up to 12 deg.
The caddie plans no further than a small risk of missing (`safe` in `swing.js`).

## What is still approximate

- The largest PGA carry miss is 2.6%. The driver is 0.9% short: 279.6 yd against 282 published.
- One drag and lift curve stands for every ball. Real balls differ.
- Gear effect is sideways only. High and low strikes do not change spin.
- The flagstick is a straight, stiff rod. Tests at Cal Poly found it can also keep off-centre putts out; the model does not show that.
- Greens have one speed and no grain.
- Trees use the original collision rule.
- Full approach shots stop within 0.5 to 2.4 yd on a flat green. That follows from the turf fit and was not checked against measured approach shots.
- Flight and long rolls play faster than real time, as before. Rolls on the green never play faster than twice real time.

## Checks

Run from this folder. None of them starts the exe.

```
node tools/fit-aero.mjs                        fit table (--fit refits)
node tools/test-physics.mjs                    flight, bounce, roll, cup, wind
node tools/bot-round.mjs real 50 mid 4         four rounds by the caddie bot, 50 ms press error
node tools/test-page.cjs modes real            opens all 11 modes in headless Chrome
node tools/test-page.cjs round real            plays 18 holes through the page
node tools/test-page.cjs settings real         settings and menus
```

The page tests use `playwright-core` from `Total Golf/tools/qa` and an installed Chrome.

## Second opinion on drag and lift

The golf-ml-v1 pack fitted its own drag and lift, and raised two points. Both were checked against the same tour tables, 21 December 2026.

| Curves, in this solver | PGA rows inside 3%, 3 yd, 3 deg | LPGA rows | Mean height error | Mean landing error |
|---|---|---|---|---|
| Ours (in use) | 12 of 12 | 7 of 11 | 1.2 yd | 1.2 deg |
| Pack values | 0 of 12 | 0 of 11 | 9.4 yd | 14.8 deg |
| Saturating lift `Cl = m S / (h + S)`, refitted to the PGA rows | 9 of 12 | 7 of 11 | 1.2 yd | 1.9 deg |

The numbers for "ours" in this section are the curves in use before the altitude refit below.

- **Drag 0.21 to 0.27.** Ours is 0.22 (driver) to 0.30 (wedge) at launch and rises as the ball slows, to 0.3 to 0.46 on average in flight. Holding drag down gives flights that are too low and land too shallow.
- **Lift levels off with spin.** Ours does already: 0.15 at the driver's spin ratio, 0.24 at a 5 iron's, 0.31 at a wedge's, then flat.

The fit was not changed.

## Trained shot model (golf-ml-v1): not in the game

`node tools/ml-parity.mjs <golf-ml folder>` compares it with this engine. It was trained on a stand-in, not on this engine. The bar was 2% carry on stock shots. 3 of 13 clubs meet it; the worst is 4.2% out. Landing angle is 3 to 18 degrees too shallow. On varied swings, wedges carry 9 to 11% too far.

Before it can be used:

1. Fix `collect.mjs`: record `spinAxis` from the result, not the requested value; take sideways distance at landing, not `end.x`, which is after the roll; use `flightTime`, not the last path time. `flatShot` gives all of these directly.
2. Drop `land_speed` or read it from `flatShot(...).ball`.
3. Retrain, and run the comparison again.
4. Fix `caddie.js`: it leaves the ball's position out, so advice is right only from the tee with the pin straight ahead.
5. Side spread and expected strokes are assumptions, and up to 0.6 strokes too hopeful from 250 yd. Do not show them as measured.

## Trained shot model, version 2: accurate, but not in the game

Checked 21 December 2026 with `tools/ml-parity.mjs`. It was trained on this engine's own shots.

- Stock carry: all 39 (13 clubs, three levels) inside 2%. Mean 0.76%, worst 1.26%. Version 1 met it on 3 of 13 clubs.
- Varied shots through `simulateReal`: mean carry error 0.4 to 1.0% per club, descent within 0.3 degrees, side within 0.1 yd on average.
- The three caddie faults of version 1 are fixed: it uses the ball's position, aims from the ball to the pin, and turns the wind into the shot.
- Played through the real gauge with 25 ms press errors, it takes 0.31 strokes a hole more than the standard caddie, give or take 0.20 (166 paired holes on The Pines and The Glades, Tour and Mid). It does not see slopes or trees, and its roll is an assumed formula. Single calls took up to 2.4 s with four tests running at once.

The working setting is on the local branch `trained-caddie`, with `tools/test-caddie.mjs` for the next version.

## Altitude, heat and cold

Refitted 21 December 2026. The air was always right (1.2250 at sea level and 15 C, 1.0476 at 1,600 m and 4.6 C). The drag was not.

**What was wrong.** Drag rose by 0.30 as the Reynolds number fell from 100,000 to 50,000. Thin or warm air lowers that number, so the ball picked up extra drag and short clubs flew shorter at altitude. The rise had been fitted to sea level flights only. Measured balls say otherwise: 0.2225 at Reynolds 81,000 and 0.226 at 180,000, at about the same spin ratio [12][13]. The old curve gave 0.327 at the first.

**Now.** Drag and lift follow spin ratio through six points each. Drag still rises at low speed, because a dimpled ball does have a critical Reynolds number, but by 0.16, centred on 70,400 and 25,000 wide. The amount, centre and width are fitted, not measured: no table of drag for a spinning ball below 70,000 was found.

**What it was matched to.** The PGA table; the measured values above, lightly; about 6% for a tour drive at 1,600 m (the 1.2% per 1,000 ft rule [14]; other published figures run from 2.5 to 4.5 yd per 1,000 ft [15]); every club gaining. The LPGA rows were never in the fit, but they were used to choose between fits that passed everything else, so they are no longer a fully blind check.

Carry in yards, same 20 C air:

| Club | Sea before | Sea now | 1,600 m before | 1,600 m now |
|---|---|---|---|---|
| Tour Driver | 275 | 280 | 288 (+4.7%) | 297 (+6.2%) |
| Tour 3 Wood | 255 | 251 | 268 (+5.2%) | 267 (+6.4%) |
| Tour 5 Iron | 200 | 198 | 209 (+4.3%) | 212 (+7.2%) |
| Tour 7 Iron | 173 | 172 | 180 (+4.0%) | 184 (+6.6%) |
| Tour 9 Iron | 154 | 153 | 157 (+2.3%) | 162 (+6.0%) |
| Tour Pitching Wedge | 140 | 139 | 141 (+1.2%) | 147 (+5.7%) |
| Tour Lob Wedge | 95 | 94 | 93 (-2.0%) | 96 (+2.6%) |
| Scratch Driver | 251 | 252 | 260 (+3.5%) | 265 (+4.9%) |
| Mid Driver | 214 | 212 | 217 (+1.3%) | 219 (+2.9%) |
| Mid 7 Iron | 131 | 133 | 130 (-1.2%) | 137 (+2.5%) |
| Mid Sand Wedge | 78 | 81 | 77 (-0.8%) | 81 (+0.7%) |

**Heat and cold.** `COLD` went from .00102 to .0005, so that air and ball together still cost 2 yd per 10 F at 150 mph [8]. A tour drive carries 271 yd at 5 C, 280 at 20 C, 285 at 35 C. Every Tour and Scratch club gains in warm air. Two slow-swing wedges lose 0.2% at 35 C; before, one lost 1.7%.

**Weak spots.** At Reynolds 70,000 the curve gives 0.354 where two measured balls gave 0.275. Landing angles are 1 to 3 degrees shallower than published for most clubs. Lift below a spin ratio of 0.05 is a straight line to zero and rests on no data.

**The caddie and water.** The shorter 3 wood showed that on The Pines the caddie judged only a perfect strike against water. It now also checks a little short, long and wide, as it already did on The Glades. With a 25 ms press error, 0.1% of its shots over 148 lies are wet; before the refit it was 0.15%.

The golf-ml samples and version 2 network above were made with the old curve. Both need the new one.
