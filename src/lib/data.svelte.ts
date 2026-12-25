// The one document the page shows (GET /api/apps), refreshed every minute while the page is
// visible. The last good copy is kept on the device, so the page opens with something even
// offline; it's labelled "Last known" once it's older than a few minutes, never shown as current.
//
// Opened with ?draft=<id> (Dashboard's Preview), the page asks for that draft of the wall instead,
// every few seconds so it follows the changes made in Dashboard, and keeps nothing on the device.

import type { Doc } from './types';
import { publicOnly } from './wall';

const KEY = 'atrium:last';

/** The draft this page previews, from ?draft= (the server checks who may see it). */
export const draftId = new URLSearchParams(location.search).get('draft');
const EVERY = draftId === null ? 60_000 : 3_000;
const SOURCE = draftId === null ? '/api/apps' : `/api/apps?draft=${encodeURIComponent(draftId)}`;
/** A request that takes longer has got lost (a phone that slept): the next one asks anew. */
const PATIENCE = 20_000;
/** Older than this, the data on screen is "last known" rather than current. */
const FRESH = 3 * 60_000;

/** The kept copy, if it's one this page can show: every app with its words, the status, the wall. */
function restore(): Doc | null {
  try {
    const doc = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Doc | null;
    const whole =
      typeof doc?.generatedAt === 'number' &&
      typeof doc.status?.overall === 'string' &&
      Array.isArray(doc.apps) &&
      doc.apps.every((a) => typeof a?.slug === 'string' && typeof a.name === 'string' && typeof a.host === 'string' && a.text?.en && a.text.de) &&
      (!doc.wall || (doc.wall.wide && doc.wall.mid && doc.wall.narrow?.heights));
    return whole ? doc : null;
  } catch {
    return null;
  }
}

/** The public part only: the owner's apps and email stay off the disk. */
function keep(doc: Doc) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...doc, at: data.at, viewer: null, apps: doc.apps.filter((a) => a.audience === 'public'), wall: publicOnly(doc.wall) }));
  } catch {
    // full or blocked: the next visit just starts empty
  }
}

const kept = draftId === null ? restore() : null;
/** `at`: when the document came, by this device's clock, which may be minutes off the server's. */
export const data = $state({ doc: kept, at: kept?.at ?? kept?.generatedAt ?? 0, now: Date.now() });

/** True once what's on screen is too old to call current. */
export const isStale = () => !data.doc || Math.abs(data.now - data.at) > FRESH;

let timer = 0;
let inflight: Promise<void> | null = null;

export function refresh(): Promise<void> {
  inflight ??= (async () => {
    try {
      const res = await fetch(SOURCE, { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(PATIENCE) });
      if (!res.ok) return;
      const doc = (await res.json()) as Doc;
      data.doc = doc;
      data.at = data.now = Date.now();
      if (draftId === null) keep(doc);
    } catch {
      // offline: keep showing what we have
    } finally {
      data.now = Date.now();
      inflight = null;
      schedule();
    }
  })();
  return inflight;
}

function schedule() {
  clearTimeout(timer);
  if (document.visibilityState === 'visible') timer = window.setTimeout(refresh, EVERY);
}

export function start() {
  void refresh();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void refresh();
    else clearTimeout(timer);
  });
  addEventListener('online', () => void refresh());
  setInterval(() => (data.now = Date.now()), 30_000);
}
