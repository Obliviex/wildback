# Wildback

A focus timer for Mac. Every minute you focus clears one piece of junk from a ruined 3D planet, and nature moves back in. There are 120 cities with 200 pieces each, so the whole planet takes about 400 hours.

- `npm install`, then `npm run dev` runs the world in a browser for working on it.
- `npm test` checks the timer, travel between cities and web addresses.
- `cd desktop && npm install && npm run dist` builds `desktop/release/Wildback.dmg`.
- `npm run site` runs the website at http://localhost:5192, and `npm run site:build` builds it into `dist-site`.

The Mac app keeps itself up to date from this repository's releases: it looks when it opens, every half hour, and when you come back to it. A release needs a higher version number and a `Wildback.dmg`.

All art, music and sounds are made in code. Your history is saved only on your Mac.
