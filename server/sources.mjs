// Live data for the tiles. This server fetches it from the apps themselves (over the LAN on the
// NAS, see the env table in the README) and hands the browser a small summary, so the page only
// ever talks to its own origin and the apps need no changes for it.
//
// Each source keeps its last good result. A page never waits on a slow app for long: a cold
// source gets a couple of seconds, after that the tile renders without its data and fills in on
// the next poll. A failed refresh keeps the old result (marked stale once it's old) and is
// retried after a short pause, so one bad minute upstream doesn't stick until a restart.
//
// No dependencies.

import { withDeadline } from './deadline.mjs';

const BERLIN = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });
/** The calendar date in Berlin, YYYY-MM-DD: Cantina's dates are local. */
export const berlinDate = (ms) => BERLIN.format(new Date(ms));

const DAY = 86_400_000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms).unref?.());

/**
 * A value with a time to live, loaded single-flight: concurrent readers share one load.
 * @template T
 * @param {() => Promise<T>} load
 * @param {{ ttl: number, retry?: number, deadline?: number, now?: () => number, name?: string }} options
 *   deadline  how long one load may take, on our own clock (deadline.mjs)
 */
export function cached(load, { ttl, retry = 30_000, deadline = 15_000, now = Date.now, name = 'source' }) {
  /** @type {{ value: T, at: number } | null} */
  let last = null;
  /** @type {Promise<void> | null} */
  let pending = null;
  let pendingSince = 0;
  let failedAt = -Infinity;

  function refresh() {
    if (pending) return pending;
    pendingSince = now();
    // A load that never settled would keep `pending` for good, and the tile on its last value,
    // refreshed never again (Clinch's poll that didn't, 2026-10-09). Past the deadline it fails.
    pending = withDeadline(deadline, () => load())
      .then((value) => {
        last = { value, at: now() };
      })
      .catch((error) => {
        failedAt = now();
        console.warn(`${name} failed: ${error?.code ?? error?.message ?? error}`);
      })
      .finally(() => {
        pending = null;
      });
    return pending;
  }

  return {
    /**
     * The last good value (null if there never was one), refreshing it when it's due.
     * @param {{ wait?: number }} [options] how long a reader with nothing cached waits for a load
     */
    async get({ wait = 2500 } = {}) {
      const due = !last || now() - last.at >= ttl;
      if (due && !pending && now() - failedAt >= retry) void refresh();
      if (!last && pending) await Promise.race([pending, sleep(wait)]);
      if (!last) return null;
      return { value: last.value, at: last.at, stale: now() - last.at > ttl * 3 };
    },

    /**
     * A load has been in flight for longer than its deadline allows, which refresh() rules out,
     * so this is true only if something else holds it. An app being down is a failing load every
     * half minute, which is this working. `/healthz` answers 503 on it.
     */
    get stuck() {
      return pending !== null && now() - pendingSince > deadline + 60_000;
    },
  };
}

/**
 * GET a JSON document, headers and body within `timeout` on our own clock (deadline.mjs). Errors
 * carry a code or a message, never the URL (it may be a LAN address).
 */
function getJson(fetcher, url, timeout) {
  return withDeadline(timeout, async (signal) => {
    let res;
    try {
      res = await fetcher(url, { headers: { accept: 'application/json' }, signal });
    } catch (error) {
      throw Object.assign(new Error('fetch failed'), { code: error?.cause?.code ?? error?.cause?.name ?? error?.name ?? 'FETCH' });
    }
    if (!res.ok) throw Object.assign(new Error('bad status'), { code: `HTTP ${res.status}` });
    return res.json();
  });
}

// --- Aale Spiele: the games Dashboard leaves on --------------------------------------------

const HEX = /^#[0-9a-f]{6}$/i;
const SHAPES = new Set(['g', 'path', 'circle', 'rect', 'ellipse', 'line', 'polyline', 'polygon']);
const ATTRIBUTES = new Set(['class', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'points', 'transform', 'opacity', 'fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap']);
const TAG = /<(\/?)([a-z]+)((?:\s+[a-z-]+="[^"]*")*)\s*(\/?)>/y;

/**
 * A game's mark as the tile may draw it ({@html}): only SVG shapes with plain geometry and colours,
 * every tag closed, nothing that loads, links or runs (no href, no url(), no on…). Null otherwise.
 */
export function cleanMark(mark) {
  if (typeof mark !== 'string' || !mark || mark.length > 8000) return null;
  TAG.lastIndex = 0;
  let open = 0;
  while (TAG.lastIndex < mark.length) {
    const at = TAG.lastIndex;
    const tag = TAG.exec(mark);
    if (!tag || tag.index !== at) return null;
    const [, closing, name, attrs, selfClosing] = tag;
    if (!SHAPES.has(name)) return null;
    if (closing) {
      if (name !== 'g' || attrs || open-- === 0) return null;
      continue;
    }
    for (const [, key, value] of attrs.matchAll(/([a-z-]+)="([^"]*)"/g)) {
      if (!ATTRIBUTES.has(key) || !/^[#\w\s.,()-]*$/.test(value) || /url|script/i.test(value)) return null;
    }
    if (name === 'g' && !selfClosing) open++;
    else if (!selfClosing) return null;
  }
  return open === 0 ? mark : null;
}

/** The games from Aale Spiele's /games.json, each checked: a game that doesn't fit is left out. */
export function summarizeAale(list) {
  const games = [];
  for (const game of Array.isArray(list) ? list : []) {
    const mark = cleanMark(game?.mark);
    const ok =
      mark &&
      typeof game.slug === 'string' && /^[a-z0-9-]{1,40}$/.test(game.slug) &&
      typeof game.name === 'string' && game.name.length > 0 && game.name.length <= 40 &&
      typeof game.host === 'string' && /^[a-z0-9.-]{1,80}$/.test(game.host) &&
      Array.isArray(game.ground) && game.ground.length === 2 && game.ground.every((c) => HEX.test(c)) &&
      HEX.test(game.ink) && HEX.test(game.spark);
    if (ok) games.push({ slug: game.slug, name: game.name, host: game.host, ground: game.ground, ink: game.ink, spark: game.spark, mark });
  }
  return { games: games.slice(0, 60) };
}

// --- Clinch: the playoff picture -------------------------------------------------------------

/** Seeds one to eight per conference from Clinch's /api/snapshot (eight shows who's first out). */
export function summarizeClinch(snapshot) {
  const conferences = (snapshot?.conferences ?? []).map((conference) => ({
    id: conference.id,
    seeds: (conference.seeds ?? [])
      .filter((team) => Number.isInteger(team.seed) && team.seed >= 1 && team.seed <= 8)
      .sort((a, b) => a.seed - b.seed)
      .map(({ seed, abbr, record, status }) => ({ seed, abbr, record, status })),
  }));
  return {
    season: snapshot?.season?.year ?? null,
    postseason: snapshot?.season?.type === 3,
    week: snapshot?.week?.number ?? null,
    live: Boolean(snapshot?.live),
    conferences,
  };
}

// --- Cantina: today's dish ---------------------------------------------------------------------

/** The sections a featured dish is taken from, in order of preference: the hot main meals first. */
const FEATURED = ['the-original', 'grill', 'f-t-vegan', 'green'];

/**
 * One dish for the tile: at the given outlet, today if it serves today, else its next day with a
 * menu. Null when the outlet has nothing ahead.
 */
export function summarizeCantina(doc, { outletId, today }) {
  const outlet = doc?.outlets?.find((o) => o.id === outletId) ?? doc?.outlets?.[0];
  if (!outlet) return null;
  const menus = doc.menus?.[outlet.id] ?? {};
  const priced = (section) => section?.dishes?.find((dish) => typeof dish.price === 'number');
  for (const date of (doc.days ?? []).filter((d) => d >= today).sort()) {
    const sections = menus[date] ?? [];
    const section = FEATURED.map((id) => sections.find((s) => s.id === id)).find(priced) ?? sections.find(priced);
    if (!section) continue;
    const dish = priced(section);
    const weekday = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0, as Cantina's hours
    const name = outlet.name.replace(/^Kochwerk\s+/i, '');
    return {
      outlet: name,
      // Cantina's own route for that outlet and day (its outletSlug()).
      path: `/${outletSlug(name)}/${date}`,
      date,
      today: date === today,
      hours: outlet.hours?.[weekday] ?? [],
      dish: {
        id: dish.id,
        name: dish.name,
        price: dish.price,
        co2: dish.co2?.rating ?? null,
        diet: dish.diet ?? null,
        photo: typeof dish.thumb === 'string' && PHOTO_PATH.test(dish.thumb) ? dish.thumb : null,
      },
    };
  }
  return null;
}

/** Cantina's outletSlug(), from the short name ("Elbe" → "elbe"). */
const outletSlug = (name) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Cantina's own photo proxy paths, the only thing /api/cantina/photo will fetch. */
export const PHOTO_PATH = /^\/img\/KMSLiveRessources\/[A-Za-z0-9_\-/]+\.(?:jpe?g|png|webp)$/;

// --- Pulse: status and uptime ------------------------------------------------------------------

/** Pulse's colours for a day: all checks up, none up, some up, or no checks at all. */
export function dayState(day) {
  if (!day || !day.checks) return 'none';
  if (day.upChecks === day.checks) return 'ok';
  if (day.upChecks === 0) return 'bad';
  return 'warn';
}

/** The last `size` UTC dates ending today, like Pulse's day buckets. */
export function dayWindow(now, size = 90) {
  return Array.from({ length: size }, (_, i) => new Date(now - (size - 1 - i) * DAY).toISOString().slice(0, 10));
}

/**
 * Per Pulse id: the state, the 90-day uptime and one tick per day (date, state, uptime, response time).
 * Only what Pulse publishes on its own public page; the URLs it checks never leave Pulse.
 */
export function summarizePulse(status, now) {
  const dates = dayWindow(now);
  const services = {};
  for (const service of status?.services ?? []) {
    const byDate = new Map((service.days ?? []).map((d) => [d.date, d]));
    services[service.id] = {
      state: service.state ?? 'unknown',
      uptime: service.uptimePct90d ?? null,
      days: dates.map((date) => {
        const day = byDate.get(date);
        return [date, dayState(day), day?.checks ? Math.round((day.upChecks / day.checks) * 1000) / 10 : null, day?.avgResponseMs ?? null];
      }),
    };
  }
  return { overall: status?.overall ?? 'unknown', checkedAt: status?.generatedAt ?? null, services };
}

// --- Wiring ------------------------------------------------------------------------------------

/**
 * @param {{
 *   upstreams: { clinch: string, cantina: string, pulse: string },
 *   cantinaOutlet?: number,
 *   fetch?: typeof fetch, now?: () => number, timeout?: number,
 * }} options
 */
export function createSources({ upstreams, cantinaOutlet = 4, fetch: fetcher = globalThis.fetch, now = Date.now, timeout = 6000 }) {
  const url = (name, path) => new URL(path, upstreams[name]).href;
  const opts = (ttl, name) => ({ ttl, now, name });

  const clinch = cached(async () => summarizeClinch(await getJson(fetcher, url('clinch', '/api/snapshot'), timeout)), opts(5 * 60_000, 'clinch'));
  const cantina = cached(async () => {
    const doc = await getJson(fetcher, url('cantina', '/api/menu'), timeout);
    return summarizeCantina(doc, { outletId: cantinaOutlet, today: berlinDate(now()) });
  }, opts(15 * 60_000, 'cantina'));
  const pulse = cached(async () => summarizePulse(await getJson(fetcher, url('pulse', '/api/status'), timeout), now()), opts(60_000, 'pulse'));
  const aale = cached(async () => summarizeAale(await getJson(fetcher, url('aale', '/games.json'), timeout)), opts(60_000, 'aale'));

  /** One photo at a time: the featured dish's. @type {{ path: string | null, body: Buffer | null, type: string | null }} */
  let photo = { path: null, body: null, type: null };

  return {
    clinch,
    cantina,
    pulse,
    aale,

    /** Whether a tile's load is stuck (cached → stuck), for `/healthz`. */
    get stuck() {
      return clinch.stuck || cantina.stuck || pulse.stuck || aale.stuck;
    },

    /** All four, each waiting at most `wait` ms when it has nothing yet. */
    async all({ wait } = {}) {
      const [c, k, p, a] = await Promise.all([clinch.get({ wait }), cantina.get({ wait }), pulse.get({ wait }), aale.get({ wait })]);
      return { clinch: c, cantina: k, pulse: p, aale: a };
    },

    /**
     * The featured dish's photo, fetched through Cantina's own image proxy. Only the dish the
     * tile currently shows: anything else is a 404, so this never becomes an open proxy.
     * @returns {Promise<{ body: Buffer, type: string } | null>}
     */
    async photo(dishId) {
      const current = (await cantina.get({ wait: 0 }))?.value;
      if (!current || String(current.dish.id) !== String(dishId) || !current.dish.photo) return null;
      if (photo.path === current.dish.photo) return photo;
      try {
        // The whole picture within the time, on our own clock: one that breaks off is no picture.
        const got = await withDeadline(timeout, async (signal) => {
          const res = await fetcher(url('cantina', current.dish.photo), { signal });
          const type = res.headers.get('content-type') ?? '';
          if (!res.ok || !/^image\/(jpeg|png|webp)$/.test(type)) return null;
          return { path: current.dish.photo, body: Buffer.from(await res.arrayBuffer()), type };
        });
        if (got) photo = got;
        return got;
      } catch {
        return null;
      }
    },
  };
}
