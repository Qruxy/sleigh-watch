# Sleigh Watch

A free family site for Christmas Eve: follow Santa's sleigh across a real globe,
find out when he reaches your town, write him a letter and get an animated reply,
and meet Rudolph and the team.

Nothing a child types leaves the device. There is no server, no account and no
tracking: the page is static files, and names, towns and letters live in the
browser's local storage.

## Run it

```bash
npm install
npm run dev          # http://localhost:4430
npm run build        # static site in out/
```

Pin the clock for testing: `/?t=2026-12-25T04:40:00Z` (add `&run=1` to let it tick).

## Deploy

Pushing to `main` builds and publishes to GitHub Pages (`.github/workflows/pages.yml`).
Optional: set a repository variable `TIP_URL` (a payment link) to show the
"$1 carrot for Rudolph" button.

Credits: globe imagery NASA Blue Marble via GIBS; map data OpenFreeMap,
OpenMapTiles and OpenStreetMap contributors; astronomy by astronomy-engine.
