# Total Golf (web)

Total Golf Rev 6 as a static website: a 3D golf game that runs in the browser, with no server code and no build dependencies. Rev 6 includes everything from the earlier revisions.

## Play it on your computer

Needs Node.js 22 or newer.

```
npm start
```

Then open http://localhost:8080. Opening `index.html` by double-clicking does not work, because the game loads its courses over HTTP.

## Deploy

Every push to `main` runs the physics tests and builds the site. Publishing to GitHub Pages stays off until you turn it on:

1. Settings > Pages > Source: **GitHub Actions**.
2. Settings > Secrets and variables > Actions > Variables: add `DEPLOY_PAGES` with the value `true`.
3. Actions > Test and deploy > **Run workflow**.

On GitHub Free, Pages needs a public repository. The published site is public in any case.

For another static host (Netlify, Cloudflare Pages, Render): build command `npm run build`, publish folder `dist`.

## What works here

- One player, and two players taking turns on one device.
- All courses and modes, Classic and Mini Golf, and shot export to CSV.
- Scores and settings are saved in the browser on that device.
- A match on two devices is turned off. It used a live connection that only exists on claude.ai. `online({use})` in `game/online.js` is the place to connect another service.

## Folders

- `game/`: the game. `game/tools/` holds its tests and is left out of the published site.
- `tools/build-site.mjs`: makes `dist/`, about 113 MB. No file is over 7 MB, so Git LFS is not needed.
- `docs/`: controls, physics and course notes, copied from the desktop edition.

## Credits

Glades terrain: USGS. Outlines: © OpenStreetMap contributors (ODbL). three.js (MIT) and Rapier (Apache 2.0).
