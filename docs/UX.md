# Total Golf: swing, golfer and screens

## The swing

Two presses. The third click is gone in both games.

1. **Press once.** The gauge fills from the bottom, even in distance: half way up is half the distance shown at the top.
2. **Press again** at the gold arrow to set power. Then a pulse runs up the bar and the golfer hits the ball.
3. **Hold a direction** while the pulse runs to bend the shot further. This is optional: the shape can be chosen before the swing.

If you never press again, the marker falls back to empty and the swing is cancelled. No stroke is counted.

| Action | Keyboard | Mouse or touch | Gamepad |
|---|---|---|---|
| Swing | Space, Space | Tap the gauge or button twice | A, A |
| Curve, high or low | Arrows or A D W S | Drag | Left stick |
| Topspin | Space twice at power | Double tap | A twice |
| Backspin | B, S or Shift | Right click or button | B |
| Super backspin | B twice | Right click twice | B twice |
| Cancel | Esc | Cancel button | X |

## Shaping a shot (Rev 6)

- Two sliders in the action box set the plan: Curve (Draw to Fade) and Height (Low to High). Keys: Z X and W S.
- The plan is what the ball does if nothing is held during the pulse. Holding a direction adds to it, up to the same limits as before.
- A curved shot starts to one side and comes down on the target line (`planShot` in `links.js`). `bend` is the angle added to the aim. It uses the assumed shot: clean lie, still air, flat ground. Wind, slope and lie still decide the real result.
- The physics did not change. Long clubs curve more than wedges, and a full curve costs a little carry.
- The curve is drawn in the player view, on the hole map and in the aerial view. The gauge shows the distances of the shaped shot.
- Putts have no shape.

## The aerial view (Rev 6)

Click the hole map, or press V. Click it again, V or Esc goes back.

| Action | Mouse or touch | Keyboard |
|---|---|---|
| Set the landing spot | Click the ground, or drag the gold target | Arrows |
| Zoom | Wheel, pinch, + and - buttons | + and - |
| Move | Drag the ground, two fingers | |
| Whole hole, landing spot | Buttons | 0 for the whole hole |

The club stays while the spot is between 55% and 100% of its distance. Outside that, the shortest club that gets there without the risk zone is picked. The swing works from here too.

## The action box (Rev 6)

One button on the right for Swing, Set Power, Shape The Shot and Skip. It does not move or change size. The left side shows the plan before the swing and the current step during it, with the same power and shape as the tall gauge.

## Rev 5 tools inside Rev 6

Everything the Rev 5 Flight Edition added is here. What changed so it fits the Rev 6 screens:

- **Shape list.** Straight, Draw, Fade, Punch and High moved from the top left into the action box. Picking one moves the two sliders. Any other slider setting reads Custom.
- **Clicking the hole map** opens the aerial view. In Rev 5 a click on the map aimed the shot. That now happens in the aerial view, on the real ground.
- **Shot Preview (P)** is off until asked for. It flies a clean strike through the real wind, ground and slopes, so it is not the plain guide line, which stays the assumed shot: still air, flat ground. It uses the planned shape and its start line. Its map line replaces the plan line while it is on.
- **Landing** moves the camera downrange from the player and first person views. In the aerial view it zooms in on the same spot.
- **First Person (1)** and the aerial swap freely. Closing the aerial goes back to the view before it.
- **Flight and replay.** The action box and its button keep their place. The replay controls sit on top of the box, and live flight numbers are at the top left.
- **Shot Lab** measures left and right from the target line, also for a shaped shot that starts off that line.
- `play.css` holds this layout and loads last. `tour.css` and `flight.css` keep the Rev 5 look of the start screen, preview and flight numbers.

## The gauge

- **Red wings** are the risk zone. Wider wings mean a bigger possible miss. Rough and sand start them lower.
- **It leans** the way the slope under the ball pushes the shot. It never shows wind or the result.
- **Green squares and a flag** show the green and the pin in range.
- **Blue fill, in feet,** for putts.

### Compared with the video

Measured frame by frame in the clip: a tall bar beside the player, even fill in about 1.6 s, distance labels, the second press, red wings, lean on slopes, green squares with a flag, the pulse, the spin label, blue putting.
Confirmed by the Super Mario Wiki: two presses, and which presses give each spin.
**Not confirmed by either:** what the red zone does to a shot, and what happens with no second press. Those rules are my own choice.
Only the mechanic was used. All drawing, sound, names and lettering are original.

## Every setting you can tune

In `swing.js`, in `TUNE`. All values are game-feel choices except `fill`, which was measured from the clip.

| Name | Value | Meaning |
|---|---|---|
| `fill` | 1600 ms | Empty to full |
| `speed` | slow 1.45, normal 1, fast .75 | Multiplies `fill` |
| `debounce` | 90 ms | Second press ignored as key bounce |
| `double` | 250 ms | Time for a double press |
| `pause` | 400 ms | From power set to the pulse |
| `pulse` | .95 | Pulse time as a share of the fill time |
| `shape` | 650 ms | Hold time for full shape |
| `snap` | relaxed .03, standard .012, tour 0 | Pull onto the arrow |
| `clean` | tee .9, fairway .86, rough .7, sand .58 | Where the risk zone starts |
| `amp` | tee .4, fairway .5, rough .85, sand 1, green .15 | Largest miss at the very top |
| `power` | 1.6 | How fast the miss grows |
| `difficulty` | relaxed, standard, tour | Moves `clean`, scales `amp` |

Also: `HIT` .07 s impact pause (`pines.js`), `PUTT_TOPS` and `SPANS` gauge scales (`links.js`), `SHAPE`, `SPINS` and `HEIGHT` (`physics-real.js`).

## The golfer is a Mee

A Mee is an original character made for this game only: real-life proportions (about seven heads tall, 1.2 to 1.9 m), drawn in code. Five come with the game: Duff, Dot, Chip, Hana and Ace. About 9,000 to 14,200 triangles each. Right-handed by default, standing left of the ball.

- **Mees** on the first screen, or **Edit Mee** in the round menu: pick one of the five, then change body, hair, face and outfit (18 parts). Drag the Mee to turn it. Save keeps it on this device, Undo Changes brings the original back.
- With two players each player has their own Mee, chosen at the top of the editor, and a ring in the player's colour at their feet. On two devices each device shows its own player's Mee to the other.
- Editing during a round changes the looks and nothing else. No part changes the swing, the clubs or the ball.
- `mees.js` is the data (the five, the parts, the saved codes), `golfer.js` draws, `mee-editor.js` and `mees.css` are the editor. To limit what players may change, edit `EDITOR` in `mees.js`: `on:false` closes the editor, and a part taken out of `parts` goes back to each Mee's own.
- The master copy is in Jarvis, `docs/total-golf/mees/`. `tools/golf_mees.py` there compares it with this folder.
**Settings, Golfer, Left-Handed** mirrors the golfer, moves the gauge to the other side and swaps the words Draw and Fade. The ball flight does not change.
The backswing follows the gauge. The club reaches the ball on the same frame that the ball leaves.

## What moved or was removed

| Before | Now |
|---|---|
| Swing dial with three clicks | Gauge with two presses |
| Pro, Tour and Assist click styles | Settings, Difficulty |
| Draw or Fade list, Spin list | Chosen during the swing |
| Course details in a wide top bar and on the map | One card: hole, stroke, pin, lie, wind, club |
| Scorecard, Course Book, Sound in the bar | Behind the ☰ button |
| ☰ went straight home | ☰ opens the menu, Leave Round goes home |
| Physics button on the home screen | Settings, Ball And Course |
| Shot numbers in a pop-up over the course | Last Shot card under the map |
| Controls shown while the ball moves | Hidden, only Skip stays |
| Stray "?" on the classic page | "Back To The Pines" |
| Sync Address and Send Rounds To Jarvis in Settings (trial, never released) | Removed. The game stands alone and only reads files in its own folder. See `EDITS.md` |

## Graphics

Settings has a Graphics choice: Auto, Low, Medium, High. Auto starts on High and steps down, between shots only, when the usual frame takes longer than 20 ms. Its last step is Low with a smaller picture. It does not step back up until the game is restarted.

| | Low | Medium | High |
|---|---|---|---|
| Live sun shadows | No, drawn tree shade | 2048 map | 4096 map |
| Trees near play | Flat pictures | Full 3D | Full 3D |
| Grass tufts near the ball | 5,000 | 24,000 | 72,000 |
| Water | Sky | Sky | Sky, trees and flag |

Frame time in ms, middle value and slowest 5%, at 1920 x 1080 on 21 December 2026. Every frame is forced to finish on the graphics card before it is timed.

| Hole | RTX 4070 High | RTX 4070 Medium | RTX 4070 Low | Intel UHD Low |
|---|---|---|---|---|
| 1, clear | 4.2 / 5.0 | 3.6 / 4.5 | 2.0 / 3.9 | 14 / 17.9 |
| 11, rain, lake | 4.9 / 5.7 | 4.0 / 5.0 | 2.4 / 4.3 | 23.5 / 28.7 |
| 8, dusk | 4.2 / 4.8 | 3.7 / 4.6 | 1.9 / 3.3 | 15 / 17.9 |
| The Glades 4, clear | 4.0 / 4.9 | 3.3 / 4.3 | 1.8 / 3.0 | 12 / 13.9 |

On a laptop with two graphics chips Windows picks which one the game gets, and it picked the Intel one here, in Chrome and in the game's own window. A page cannot set this itself. `Play Total Golf.cmd` in the Total Golf folder asks for the fast chip, for that start only. Settings shows the chip in use. In the installed app on hole 11 in rain, High: 74 ms a frame on the Intel chip, about 8 ms on the RTX 4070.

## Who does what

| Work | Where |
|---|---|
| Drawing, shadows, water, grass sway, rain | Graphics card |
| Ball flight, bounce, roll, rules, shot preview, gauge | Processor, main thread. One ball is a few ms |
| Caddie's advice, where the grass tufts stand | Processor, own thread: `thinker.js`, reached through `helper.js` |

- The next shot is worked out while the last one flies, so the answer is usually there when the ball stops. If that thread is missing or late, the main thread works it out. The answers are identical (`tools/test-thinker.cjs`).
- When a hole opens, the graphics card prepares its programs in the background while the last picture stays up. They are kept for later holes. `tee()` waits for them, with the swing button on Opening.
- Measure with `tools/perf-page.cjs`.

Files: `look.js` light, sky, haze, quality. `turf.js` ground, sand, water. `trees.js` trees. `details.js` grass, marks, rain, ball. `scenery.js` puts a hole together. Everything is drawn by code. There are no outside pictures or models, so there are no licences to track.

## Function checklist

Everything here must keep working. The test that covers it is on the right.

| Function | Test |
|---|---|
| Quick Play, Front Nine, Back Nine, Championship 18, Career Tour, Match Play, Driving Range, Putting Green, Closest To Pin, Long Drive, Daily Challenge | `modes` |
| A full 18 holes to the results card | `round` |
| Clear Skies, Golden Hour, Gusty, Rain | `modes`, `scene` |
| Aerial view: open, aim, drag, zoom, move, swing from it. The button stays in one place | `aerial` |
| Planned shape, window sizes | `shape`, `test-shape.mjs` |
| Two-press swing, shape, height, top, back and super spin, risk zone, cancel | `input` |
| Keyboard, mouse, touch, gamepad, hold to charge | `input` |
| Launch monitor on the range | `input` |
| Golfer meets the ball, right and left handed | `avatar` |
| Mees: pick, change, save, undo, two players, two devices | `mees`, `test-mees.mjs`, `online` |
| Player level, greens, ground, temperature, altitude, risk zone, physics, graphics | `settings`, `auto` |
| Replay, menu, scorecard, How To Play, Leave Round, leaving in mid-flight | `settings` |
| Course Book, 146 layouts with pictures, play from the book | `book` |
| The Glades, 18 surveyed holes | `glades`, `test-survey.mjs` |
| Azalea Valley, Pacific Cliffs, Auld Links | `course real <pictures> <id> <from> <to>`, `test-survey.mjs 1 18 <id>` |
| Aerial, flyover, caddie | `look` for aerial and flyover, the caddie plays every test shot |
| Putt Putt and classic Full Golf | `classic` opens it and plays one swing. `fp.js` is unchanged |

Not covered by a test: sound, Resume after a restart, and a real gamepad or touch screen.

## Two players

One device, two people taking turns. `1 Player / 2 Players` is on the first screen for Quick Play, Front Nine, Back Nine, Championship 18, Closest To Pin and Long Drive. Match Play always has two.

- Each player has a name (12 characters), a colour, a ball and a golfer. Gold tees off first; later the winner of the last hole does.
- After each shot the ball farther from the pin plays next. A banner names the player and what the last shot did.
- The other ball keeps its place on the course, with a name and distance. It is also on the hole map. Balls do not hit each other.
- The other golfer waits by their own ball when it is over 30 m away, otherwise in front of the hitter on the left.
- Fewest strokes wins, or most holes in Match Play. Rounds are saved after each shot, as with one player.
- Clubhouse numbers count player 1 only. Tour Six, Target Ladder, Career Tour, Daily Challenge and the practice areas are for one player.
- Turn order and results are in `duo.js`, the screen parts in `pines.js` under "two players".

## Two devices

One match, each player on their own phone or computer. Web edition only: it uses the live connection that the artifact page gives to the people who have it open (`claude.use('room')`, declared as `room`). Elsewhere the 2 Devices button is hidden or says what is missing.

- 2 Devices, Start Match on one device, Join on the other. The one who starts sets the mode, course, weather, physics, difficulty and course settings for both. Imported edits are left out while it lasts, so the ground is the same.
- Only the player whose turn it is can swing. The other sees them aim, take the club back and hit, with the same flight, and gets the turn when the ball stops.
- The device that swings works the shot out once and sends the flight. The other draws it and never simulates it.
- Each device shows a card with the whole state of the match and the last shot (under 4 KB, checked by the tests). So a lost connection or a reload repairs itself: Rejoin is on the first screen, and missed shots are caught up.
- Leave Round ends the match for both and gives each player their own settings back. Clubhouse numbers count your own shots.
- What arrives from the other device is checked in `online.js` before use. The screen parts are in `pines.js` under "two devices".

## Web edition

`node tools/build-web.mjs <folder>` copies the game without tools, notes and unused media (about 106 MB) and marks `index.html` as the web edition. It must be served as a site; it does not open by double-clicking `index.html`. There the classic game opens over the page instead of replacing it, and Shot Lab copies its table instead of saving a file. Everything else is the same code. Rounds and settings stay in the browser that played them.

## Tests

```
node tools/test-page.cjs modes real       all 11 modes
node tools/test-page.cjs two real         two players: turns, both balls, resume, results
ROOT=<folder> node tools/test-page.cjs web real   the web edition
ROOT=<folder> node tools/test-page.cjs online real   two devices, on the web edition. PART=basics, round or modes runs a third
node tools/test-online.mjs                a shot survives being sent, bad data is refused
node tools/test-page.cjs input real       keyboard, mouse, touch, gamepad, hold to charge
node tools/test-page.cjs aerial real      the aerial view and the fixed button
node tools/test-page.cjs shape real       planned shapes, four window sizes
node tools/test-shape.mjs                 shaped shots land on the target line, both physics
node tools/test-page.cjs avatar real      club meets ball, both hands. Needs a free graphics card or GFX=low
node tools/test-page.cjs mees real        the Mee editor, saved Mees, two players, window sizes
node tools/test-mees.mjs                  Mee data, saved codes, bad data refused
node tools/test-page.cjs settings real    settings and menus
node tools/test-page.cjs round real       18 holes
node tools/test-page.cjs classic real     classic page, one two-press swing
node tools/test-page.cjs frames real      frame time, GFX=high and RTX=1 pick level and chip
node tools/test-page.cjs auto real        Auto steps down on a slow chip, stays High on a fast one
node tools/test-page.cjs scene real renders "0:clear:-:-:-:a,g,2400"  chosen moments
node tools/test-page.cjs clip real renders 2 clear  records one hole
node tools/test-page.cjs pictures real renders
node tools/bot-round.mjs real 35 tour 4   bot with a 35 ms press error
```

`real` can be `arcade` in each. `NODRAW=1` skips the 3D drawing on a computer without a graphics chip. Touch and gamepad were tested with simulated input, not real devices.

## Set rounds: Play Through

Every course can be played as a set round: its holes in order, with no picking between them. The round is the whole course, or a stretch of 6 or 3 holes, and it can start at any hole. A stretch that runs past the last hole carries on at the first, so 6 holes from the 16th are 16, 17, 18, 1, 2, 3.

Main game (The Pines, The Glades, Azalea Valley, Pacific Cliffs, Auld Links): the mode is **Play Through**, in the mode list and as the second featured mode. Three boxes sit beside it: the course, the number of holes (18, 6 or 3) and the start hole. The line under the players says which holes will be played, and the course line shows the par and length of that stretch. It is stroke play, saved after each shot like Championship 18, and Resume brings it back. With 2 Players, or 2 Devices on the web link, both play the same stretch. Front Nine, Back Nine, Championship 18 and every other mode are unchanged.

In the code: `setIds()` in `pines.js` makes the hole list from the three boxes (`#venue`, `#setSpan`, `#setFrom`), and the round then runs on `roundData.ids` like any other. `set` is in `TWO` in `duo.js`, which is what allows two players and a match on two devices.

Classic and mini golf (Tour 18, Arcade Garden, Home Course, Legends): two boxes beside the course box, the number of holes (the whole course, 6 or 3) and **From Hole**. Changing either starts a new round on that stretch. The scorecard dims the holes outside the stretch, the running score and the final line count only the stretch, and the best round is kept for whole courses only. The choice is remembered (`mg-round` in the browser's storage). In the code: `rFirst`, `rLen`, `inRound()` and `setRound()` in `classic.html`.

Tests: `node tools/test-page.cjs set` (main game) and `node tools/test-classic-rounds.cjs` (classic).

## Bunkers and water with depth

`traps.js` shapes the ground once per hole, when the hole is first needed. The ball, the lie, the caddie, the picture and the shade all use that same ground. Numbers are in `TRAPS` at the top of the file.

- **Bunkers** are dug 0.5 to 1.35 m below the turf (greenside a little deeper, fairway a little shallower). The face towards the pin is steep with a cut lip and a low mound behind it. The side towards the tee is a gentle way in. Floors are flatter than the hillside.
- **Ponds** stand lower than before, and the turf slopes down to them. Under a hillside the bank is cut back so that it does not end in a cliff.
- **The Pines** have wavy outlines instead of plain ellipses (`wavy()` and `edge()`, repeated in `turf.js` and `map.js`), and a half-metre grid instead of one metre. Trees stay where they were.
- **The Glades** and other surveyed courses keep their outlines. A bunker the survey shows deeper stays that deep. Sand over 900 m² is a shallow waste area; if it touches water it is a beach and is left alone. A course or hole can set its own `bunkers: {depth, slope}` in its register (COURSES.md).
- Groomed edges: every bunker has a mown band of turf round it (`band`, 0.9 m) and a thin, clean-cut lip. Sand never touches a green: a collar of turf (`collar`, 1.25 m) lies between them, in the picture and for the ball. Sand and green outlines are smoothed when a hole loads, and the turf rolls over into the sand. The numbers are in `TRAPS` in traps.js; the collar formula is repeated in turf.js.
- Greens and tees are not changed. Course editor saves from before 31 December 2026 (Pines 4, 11 and 16) are sculpted when loaded; later saves keep their own heights.
- **Drawing**: walls hide sky and sun from the sand (`hollows()`), rake lines, damp sand under the lip, and a pond bed that slopes away and fades with depth.

Tests: `node tools/test-traps.mjs [from] [to]` (hole numbers 0 to 17 and 100 up).

## Putt Putt on the Blender holes

All 36 Putt Putt holes (Tour 18 and Arcade Garden) lie on their Blender file. `putt3d/<course>-NN.jpg` is the hole rendered from straight above, 8 x 5 Blender units = the 800 x 500 playing area, so every board, post and cup in the picture is where the ball meets it. `putt3d/<course>-NN.glb` is the same scene for the 3D view.

- **From above** (the default): the picture lies under the live ball, flag, spinner, gates, moving water and aim line.
- **Play In 3D** (button beside Change Game): the same hole from behind the ball, with the two-press swing and the follow camera of Full Golf. The choice is remembered (`mg-view-putt`).
- Ball physics, scoring, rounds and the scorecard are unchanged.
- Holes 6, 7 and 18 of Tour 18 have a saved version from the course editor. Both versions are rendered (`-e` is the saved one).
- A hole you reshape in the built-in editor goes back to the drawn look, because its picture would no longer fit. `artKey()` in `classic.html` decides this.

Rebuild after a layout change: `python3 tools/putt3d/dress.py <folder with the Atlas .blend files> tools/putt3d/holes.json <output folder> 1600 10 tour-09` (needs Blender's Python module `bpy`, numpy and Pillow; about 20 s a hole). It writes the .jpg, the .glb and a dressed .blend. Then run `tools/putt3d/small.mjs` on the .glb files (smaller numbers, same shapes). The source files are Rev 3's `assets/blender/Atlas`; the dressed ones are in `Rev6/media/Putt Putt Blender`.

Tests: `node tools/test-putt3d.cjs [picture folder]` (`FROM` and `TO` pick part of the 36 holes).

## Library files are compact builds

`three.core.js`, `three.module.js`, `GLTFLoader.js`, `BufferGeometryUtils.js` and `SkeletonUtils.js` are three.js 0.188.0 (MIT), the same code as before in compact form: 2.35 MB became 0.85 MB. The readable originals were checked against the npm package (same bytes) before the change, and each compact file exports the same names. To redo it for another version, take the files from the `three` npm package (`build/` and `examples/jsm/`), point the three loader files' imports at `./three.module.js`, and run for each file:

```
esbuild <file> --minify --format=esm --legal-comments=inline --charset=utf8 --outfile=<same name>
```

`rapier.js` (mini golf collisions, Rapier 2D 0.21.0) is the same engine, with its compiled part stored gzip-compressed inside the file and unpacked by the browser when the classic page starts: 3.4 MB became 1.4 MB. `node tools/pack-rapier.mjs <rapier.js as shipped in @dimforge/rapier2d-compat> <output>` makes it and checks that the unpacked bytes equal the original. A browser without `DecompressionStream` (before 2023) cannot load it and plays mini golf with the built-in collisions, as it already did whenever Rapier failed to load. 144 shots over all 36 mini golf holes stop in exactly the same place with the old and the new file.

All code files together went from 6.22 MB to 2.72 MB.

The game's own code was searched for unused and repeated parts (unused names, exports nobody imports, repeated blocks, style rules for elements that are gone, and which code the tests never run). It had little: the Arcade model's unused copy of the course tables, eight unused names and seven old style rules were removed.
