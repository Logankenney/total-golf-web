# Course Edits

How Total Golf finds, checks and plays holes changed in the course editor. The game reads files that are already in its own folder. It has no network client, no address to set and no link to any other program.
Code: `edits.js` (sources and checks), `survey.js` `editedHole` (play), `classic.html` `putEdits` (mini golf).

## Hole ids

`<course>-<NN>`, two digits: `pines-01..20` (19 is the range, 20 the putting green), `glades-01..18`, `home-01..09`, `legends-01..09`, `tour-01..18`, `garden-01..18`. Anything else is ignored.

## Sources

The newest valid edit of a hole wins, by its updated time. The Course Book shows which source it came from.

| Source | Where | Updated time |
|---|---|---|
| Built In | `resources/edits/<id>.json`, listed in `resources/edits/index.json` | the time in the index, else `saved` in the file |
| Imported | Course Book, Import Edit | when it was imported |

The editor on this computer (`admin/`) saves to `resources/edits/<id>.json`, all in one folder, and moves the version it replaces to `admin/history/<id>/<time>.json`. Its index is `{"version":1,"holes":{"glades-16":"2026-12-21T17:00:00Z"}}`. An entry may also be `{"updated":..., "version":..., "file":"glades/16.json"}`.

The editor's server shows the game at `/game/`, so Play This Hole reads a save at once. It opens `index.html?hole=<id>` or `classic.html?hole=<id>`. The packaged app holds the edits that were in the folder when it was built.

## Feeding the game from outside

A program outside the game may put edits in `resources/edits/`. The game reads them as Built In when the page next loads. Such a program must follow the editor's order: move the old file to `admin/history/<id>/`, write the new one whole, then update `index.json` with the edit's own `saved` time.

## Edit file

What the editor saves. The game uses the fields marked with a star and ignores the rest.

| Field | Value |
|---|---|
| `format` * | `"golf-hole-edit"` |
| `version` * | `1` |
| `id` * | the hole id |
| `grid` * | `{cell, cols, rows, x0, y0}` in metres. Row 0 is the tee end, points run along x first |
| `tee`, `pin` * | `[x, y, height]`, x right and y down the hole |
| `water_level` * | `null` (each water point has its own height) or one height for all water |
| `fairway` * | `[{x, y, w}]`, the line the caddie and map follow |
| `height` * | `{min_m, data}`: base64 of unsigned 16 bit little-endian millimetres above `min_m` |
| `zones` * | `{data}`: base64 of one byte per point |
| `classic` * | mini golf only: `{start, cup, shape, height, zones}` in the classic game's pixels, 100 to a metre |
| `saved` * | time of the save, used when the source gives none |
| `name`, `par`, `card_yards`, `units`, `frame`, `stats`, `zone_ids` | not used. Name, par, wind and trees stay the hole's own |

Zones: 0 outside, 1 tee, 2 fairway, 21 rough, 22 brush, 23 sand, 24 water, 25 penalty, 31 green rough, 32 fringe, 33 green, 34 tap in.

Exports from the first editor have `slug` and `hole` and no `id`. Only its Glades 15 to 18 can be imported, because its other numbering does not match this game.

## Checks

A file that fails any of these is not used. The Course Book says why, and the next newest valid edit or the original plays.

- At most 40 MB of text and 2,000,000 points. `cols` and `rows` 2 to 4,000, `cell` 0.01 to 5 m, no side over 2,000 m
- Height and zone data exactly the size of the grid, and only known zone ids
- Every number finite. No point more than 300 m above or below the tee
- Tee and pin on the grid, 3 m or more apart (0.2 m for mini golf). Pin not on water or outside. Tee the same, except in mini golf
- At most 400 fairway points
- Mini golf: start, cup, an outline of 3 or more points, and both grids of at most 20,000 cells

## In play

The edited tee becomes 0, 0. The ground, lies, yardage, caddie, map and drawing all read the same grid. Trees are dropped where their ground was changed to something other than rough. Edited mini golf holes play from above, because their first person pictures show the old ground.

## Kept on this computer

| Key | Holds |
|---|---|
| IndexedDB `total-golf-edits`, store `edits`, key `import:<id>` | `{key, id, source, updated, version, text}` |
| localStorage `tg-original` | ids set to Original |

These belong to the address the game runs at, so the app and the editor's `/game/` keep separate choices and imports.

An earlier trial version could also hold `sync:` rows, `tg-sync`, `tg-rounds` and `tg-device`. The game ignores them. That code is on the local branch `jarvis-in-game`.

## Tests

    node tools/test-edits.mjs
    node tools/test-edits-page.cjs play|alone|classic
    node tools/test-editor.cjs <copy of the editor> <its code> [pictures]
