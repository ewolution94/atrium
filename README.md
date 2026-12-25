# Atrium

The ewolution apps in one place, at apps.ewolution.cloud. Each app gets a tile that shows a live
glimpse of it: Clinch's current playoff seeds, today's dish at the canteen from Cantina, 90 days of
uptime from Pulse. Apps without data to share show their motif. A tile opens the app's own page
(its write-up line, status, uptime and links), and from there the app itself.

Svelte 5 and Vite in front, a zero-dependency Node server behind, Folio's shared tokens and
elements throughout.

## How it works

- **Nothing is discovered.** The apps are listed in `server/catalog.mjs`, with the landing's own
  line and description for each (English and German), so the two sites never disagree.
- **The server fetches the live data, the browser never does.** `server/sources.mjs` reads
  Clinch's `/api/snapshot`, Cantina's `/api/menu`, Pulse's `/api/status` and Aale Spiele's
  `/games.json` (over the LAN on the NAS), keeps the last good copy of each and serves a small
  summary as `GET /api/apps`. The page only talks to its own origin, so the CSP stays `'self'`.
  - A cold source gets 2.5 s, then the tile renders without its data and fills in on the next
    poll. A failed refresh keeps the old data (marked stale once it's three refreshes old) and is
    retried after 30 s.
  - Refreshes: Pulse and Aale Spiele every minute, Clinch every 5, Cantina every 15.
  - Aale Spiele's tile spins through the games the app shows (Dashboard turns them on and off),
    drawn as the app draws them. Each drawing is markup the tile renders, so the server lets
    through only plain SVG shapes with geometry and colours (`cleanMark`); a game that fails any
    check is left out, and below three games the window shows empty rows.
  - The dish photo comes through `/api/cantina/photo?d=<dish>`, which only ever fetches the
    featured dish's image from Cantina's own image proxy, so it can't be used as an open proxy.
- **Status comes from Pulse.** Each tile's dot, the wall's summary line and an app page's 90 ticks
  are Pulse's states and uptime. Pulse doesn't check itself; its own dot says whether it answered.
- **The page refreshes every minute while visible**, keeps the last good copy on the device, and
  says "Last known" once that copy is more than three minutes old.
- **The wall's layout is data, and Dashboard can change it.** `server/wall.json` is the built-in
  layout: each tile's spot on the 12-column grid (wide) and the 6-column one (mid, up to 1100 px),
  as `[column, row, width, height]` in cells, and its height in the phone's one column (up to
  720 px). `server/wall.mjs` announces it to Dashboard as the `wall` setting, with each tile's
  smallest spot (three columns by one row; Clinch four by three, Cantina three by two), and polls
  Dashboard's value with Folio's `config-server`. A value with a tile off the grid, on another or
  below its smallest spot is refused whole, and wall.json stays. `/api/apps` carries the layout
  for the apps its viewer sees, so a guest's never names the owner's. With `DASHBOARD_URL` unset
  or Dashboard down, the wall is wall.json. An app without a spot flows in after the others, and
  one without a drawing of its own shows its icon (`viz/Generic.svelte`).
- **The language and theme start from Dashboard's.** The same manifest takes the family's `lang`
  and `theme`; the server puts those two (never the wall) first in the page as `#ewo-config`, and
  `public/boot.js` applies them before first paint on a device that hasn't picked
  (`src/lib/defaults.ts`). A choice made on the device wins; with nothing set it's the browser's
  language and the system's theme, as before.
- **Two layouts**, a bento wall and app icons like a home screen, kept per device. ⌘K (Ctrl K, or
  `/`) opens a launcher: Enter opens the app, Shift+Enter its page here.
- **An app's page is a page**, not an overlay (`/clinch`): Back works, it scrolls and shares like
  any page. The tile grows into it with a view transition where the browser has them.
- **Calm by default.** The dot field behind the page only draws while the mouse moves; tiles
  animate only while hovered; hover pauses while the page scrolls (`src/lib/scrolling.ts`).

## Sign-in

Census, Folio and Dashboard are on the catalog with `audience: 'owner'`: they never leave the
server for a guest, not even their names. Signing in shows them on the wall under "Only for you".

On since 2026-11-24. It's off unless `ATRIUM_ACCESS_TEAM`, `ATRIUM_ACCESS_AUD` and
`ATRIUM_SESSION_SECRET` (at least 32 characters) are all set. The pieces:

1. The Access application "Atrium sign-in" covers only `apps.ewolution.cloud/login`, with the
   owner's policy; the rest of the site stays public
   (`cloudflare.mjs protect apps --path login --name "Atrium sign-in" --like dashboard`).
2. Its AUD tag and a random session secret are the stack's variables, piped in without being shown:
   `{ node .claude/skills/cloudflare/cloudflare.mjs aud "Atrium sign-in"; openssl rand -base64 48; } |
   node .claude/skills/portainer/portainer.mjs env atrium ATRIUM_ACCESS_AUD ATRIUM_SESSION_SECRET`
   (from the workspace; `--yes` to apply). Optionally `ATRIUM_OWNERS=<email>`.

The footer shows "Sign in". `/login` goes through Access; the server checks Access's token
itself (the NAS port would skip Access), like Census does, and answers with its own signed session
cookie (HttpOnly, Secure, SameSite=Lax, 30 days). `/logout` drops it and ends the Access session.
A guest never gets a cookie.

**Draft previews.** Dashboard's wall editor keeps a copy of an unapplied wall under a random id and
links to `/?draft=<id>`. For the signed-in owner, `/api/apps?draft=<id>` reads that copy from
Dashboard's apps' port (`GET /v1/draft/atrium/<id>`), checks it like a value, and answers with it
instead of the live wall; the page says so in a banner and asks every 3 s, so it follows each change
in Dashboard, and keeps nothing on the device. A guest gets the live wall and a "Sign in" that comes
back to the preview (`/login?draft=<id>`). Applied, discarded or a day old, the draft is gone and the
banner says the wall below is the live one.

## Run it

```bash
npm install
npm run dev        # http://localhost:5400, with the same API as production
npm test           # the server: sources, sign-in, API
npm run check      # svelte-check
npm run build && npm start   # the production server on :8080 (or --port 5401)
```

The browser tests are `tests/e2e/app.mjs`, run with Folio's runner before a push (local only, with
stand-ins for the apps the tiles read): `node folio/e2e/run.mjs atrium` from `development/`.

Locally the API reads the apps' public hostnames. On the managed Mac, Node may need
`NODE_USE_SYSTEM_CA=1` for those (`learnings/local-machine.md`); the `atrium-dev` and
`atrium-prod` entries in `development/.claude/launch.json` set it.

## Deploy (NAS)

Like the other apps:

- `ci.yml` runs the typecheck, the tests and the build, then smoke-tests the production server
  with every upstream down (the page and the API still answer, no owner app reaches a guest,
  sign-in is off, the photo route refuses other dishes).
- `docker-publish.yml` gates on `ci.yml`, then pushes `ghcr.io/ewolution94/atrium:latest` for
  amd64 and arm64. A push to `release` is the whole deploy; Watchtower picks it up.
- The NAS runs `deploy/portainer-stack.yml` on port **5400**. It joins the external network
  `ewolution`, where Census listens as `census:4901` and Dashboard's apps' port as
  `dashboard:8081`.
- Atrium keeps no state, so the stack has no volume.

| Variable | Default | Purpose |
|---|---|---|
| `PORT` / `--port` | `8080` | Listen port |
| `ATRIUM_CLINCH` | `https://clinch.ewolution.cloud` | Where Clinch's API is read (`http://192.168.178.36:4600` on the NAS) |
| `ATRIUM_CANTINA` | `https://cantina.ewolution.cloud` | Where Cantina's API and photos are read |
| `ATRIUM_PULSE` | `https://pulse.ewolution.cloud` | Where Pulse's status is read |
| `ATRIUM_AALE` | `https://aale-spiele.ewolution.cloud` | Where Aale Spiele's games are read (`/games.json`: the ones Dashboard leaves on, with their drawings) |
| `ATRIUM_CANTINA_OUTLET` | `4` | The canteen outlet on the tile (4 = Kochwerk Elbe) |
| `ATRIUM_CENSUS` | off | Census's ingest origin, `http://census:4901` on the NAS |
| `DASHBOARD_URL` | off | Dashboard's apps' port, `http://dashboard:8081` on the NAS: the wall's layout, the language and theme a device that hasn't picked starts from (the family's, or Atrium's own), and the feedback button's relay (`server/feedback.mjs`). Off or down: the built-in ones, as before |
| `ATRIUM_ACCESS_TEAM` | off | Cloudflare Access team domain, for sign-in |
| `ATRIUM_ACCESS_AUD` | off | The Access application's AUD tag |
| `ATRIUM_SESSION_SECRET` | off | Signs the session cookie; at least 32 characters |
| `ATRIUM_OWNERS` | anyone Access allows | Comma-separated emails that count as the owner |

## Adding an app

1. An entry in `server/catalog.mjs` (`audience: 'owner'` to keep it to the owner). Its `pulse` id
   must match the app's id in Pulse's `services.json`.
2. Its icon as `public/apps/<slug>.svg` (from the app's `brand/app-icon.svg`).
3. A motif or a live glimpse in `src/components/viz/`, wired in `src/components/Viz.svelte`;
   until then the tile shows its icon.
4. Its spots in `server/wall.json`, at `wide` and `mid` in its group (`tests/wall.test.mjs` fails
   without them), and a smallest spot in `MIN` in `server/wall.mjs` if its drawing needs more than
   three columns by one row. Dashboard's editor moves it from there.

## Project layout

```
server/
  server.mjs        static files, security headers, /healthz, shutdown
  api.mjs           /api/apps, /api/cantina/photo; shared with the Vite dev server
  catalog.mjs       the apps and what Atrium says about them
  wall.json         the wall's built-in layout; wall.mjs makes it Dashboard's `wall` setting
  sources.mjs       live data from Clinch, Cantina, Pulse and Aale Spiele, cached
  auth.mjs          the optional owner sign-in (Cloudflare Access + a signed cookie)
  census.mjs        the forwarder for Census's beacon (/_e, /_e.js)
src/
  App.svelte        the wall or an app's page, the launcher
  components/       Bar, Intro, Wall, Tile, Icons, AppPage, Palette, Uptime, Footer, Field
  components/viz/   one glimpse or motif per app
  lib/              data, route, i18n (EN/DE), wall (spots from the layout), transition, field, scrolling, census
public/             boot.js (theme and language before paint), sw.js, manifest, icons, apps/
vendor/ewo/         Folio's tokens, fonts and elements (`npm run vendor -- atrium` in Folio)
brand/              the app icon (Field style, see development/plans/app-icons)
tests/              node --test, with trimmed copies of the apps' real answers in fixtures/
```
