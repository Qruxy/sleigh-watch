# Sleigh Watch

Sleigh Watch is a free Christmas village for families. Tap the tree to light it, collect stars, open a new ornament on each of the 24 days of Advent or take a practice flight. Tap Pip the snowy owl for a hint about where to go next.

- **Track Santa on a real globe.** He visits 1,386 real towns near each one's local midnight, starting from his workshop at the North Pole.
- **Plan Christmas Eve.** Sunset, bedtime by age, the time Santa reaches your town, and a Goodnight screen.
- **Write Santa a letter.** Choose picture stickers or type your wishes. Watch Pip carry the letter north, then save Santa's reply as a picture.
- **North Pole Cam.** Security-camera photos of Santa and the elves holding the child's real letter, made on the device.
- **Meet Rudolph and the team.** Find each reindeer's favourite snack. Feed all nine to earn the Stable Helper postmark.
- **Scout elf ideas** for grown-ups.
- **Letter Wall** (optional): first names, towns and one wish from families who choose to share, moderated.

Nothing a child types leaves the device, apart from what a grown-up chooses to pin to the Letter Wall. Names, towns, letters and photos live in the browser. The North Pole Cam places the letter into the pictures in the browser, so photos are never uploaded.

## Run it

```bash
npm install
npm run dev          # http://localhost:4430
npm run build        # static site in out/
```

Pin the clock for testing: `/?t=2026-12-25T04:40:00Z` (add `&run=1` to let it tick).

The `predev` and `prebuild` scripts regenerate `public/towns/index.json` from the town files and time zones in this repository. Town search fetches this file once and filters it on the device, keeping typed letters out of request URLs.

## Deploy

Pushing to `main` builds and publishes to GitHub Pages (`.github/workflows/pages.yml`).

Optional repository variables (Settings → Secrets and variables → Actions → Variables). Each one switches a feature on:

| Variable | What it does |
|---|---|
| `TIP_URL` | A payment link. Shows a "Give Rudolph a $1 carrot" button in the grown-ups corner. |
| `CAM_PAY_URL` | A payment link for the North Pole Cam pack. Until someone pays, the pictures carry a PREVIEW stamp. Set the link's success redirect to `https://<you>.github.io/sleigh-watch/?cam=thanks#cam`; that unlocks full pictures on that device. This is an honour system with no server check, which suits a $1–2 extra. |
| `WALL_URL` | The address of the Letter Wall worker (below). Shows the wall. |

### Letter Wall worker (`wall/`)

A Cloudflare Worker with one D1 table. Both run on Cloudflare's free tier.

```bash
cd wall
npm install
npx wrangler login
npx wrangler d1 create sleigh-watch-wall     # put the printed database_id into wrangler.toml
npm run db:remote                            # create the table
npx wrangler secret put ADMIN_KEY            # a long random string; it opens the moderator page
npm run deploy                               # prints https://sleigh-watch-wall.<account>.workers.dev
```

Then set `WALL_URL` to that address and push. Moderate at `<worker>/admin?key=<ADMIN_KEY>`. Letters stay hidden until approved, unless `AUTO_APPROVE = "1"` is set in `wrangler.toml`.

Tests: `npm test` checks the word filter. Run `npm run db:local && npm run dev`, then `ADMIN_KEY=... node test.mjs http://127.0.0.1:8871` to check the whole flow.

## Credits

- Globe imagery: NASA Blue Marble via GIBS.
- Map data: OpenFreeMap, OpenMapTiles and OpenStreetMap contributors.
- Towns: GeoNames (CC BY 4.0).
- Artwork, including the North Pole Cam rooms: made for Sleigh Watch.
