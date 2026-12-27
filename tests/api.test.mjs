import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { createApi, readConfig } from '../server/api.mjs';

const fixture = (name) => readFileSync(new URL(`fixtures/${name}`, import.meta.url), 'utf8');
const NOW = Date.UTC(2026, 9, 2, 15, 40);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

/** The four apps, as seen over the LAN, plus Cantina's image proxy. */
const requested = [];
async function upstream(url) {
  const { host, pathname } = new URL(url);
  requested.push(`${host}${pathname}`);
  const body = {
    'clinch.lan/api/snapshot': fixture('clinch-snapshot.json'),
    'cantina.lan/api/menu': fixture('cantina-menu.json'),
    'pulse.lan/api/status': fixture('pulse-status.json'),
    'aale.lan/games.json': fixture('aale-games.json'),
  }[`${host}${pathname}`];
  if (body) return new Response(body, { headers: { 'content-type': 'application/json' } });
  if (host === 'cantina.lan' && pathname.startsWith('/img/')) return new Response(JPEG, { headers: { 'content-type': 'image/jpeg' } });
  return new Response('nope', { status: 404 });
}

const config = readConfig({ ATRIUM_CLINCH: 'http://clinch.lan', ATRIUM_CANTINA: 'http://cantina.lan', ATRIUM_PULSE: 'http://pulse.lan', ATRIUM_AALE: 'http://aale.lan' });
let base;
let server;

before(async () => {
  // Sign-in on, with a stand-in for Cloudflare's check.
  const api = createApi(
    { ...config, auth: { team: 'team.example', aud: 'aud', secret: 's'.repeat(40) } },
    { fetch: upstream, now: () => NOW, verifier: { verify: async (t) => (t === 'good' ? 'owner@example.com' : undefined) } },
  );
  server = http.createServer(async (req, res) => {
    if (!(await api(req, res))) res.writeHead(418).end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test('a guest sees the twelve public apps and the private ones, with status and live tiles', async () => {
  const res = await fetch(`${base}/api/apps`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.match(res.headers.get('vary'), /cookie/);
  const doc = await res.json();
  assert.equal(doc.login, true);
  assert.equal(doc.viewer, null);
  assert.deepEqual(
    doc.apps.map((a) => a.slug),
    ['clinch', 'planum', 'pulse', 'cantina', 'axioma', 'fermata', 'aale-spiele', 'tcgsl', 'schaetzle', 'vollmond', 'kritzle', 'cdnms', 'stichle', 'stammtisch', 'wuerfle', 'yksi', 'skibbo', 'randomiser', 'curveextreme', 'pokeproxy', 'pitcher', 'fundus', 'linea', 'wichtle', 'continuum', 'taeterle', 'mememaker', 'rewind', 'verso', 'encore', 'werkling', 'arcanum', 'haeusle'],
  );
  assert.equal(doc.status.overall, 'operational');

  const by = Object.fromEntries(doc.apps.map((a) => [a.slug, a]));
  assert.equal(by.clinch.url, 'https://clinch.ewolution.cloud/');
  assert.equal(by.clinch.writeup, 'https://ewolution.cloud/clinch/');
  assert.equal(by.clinch.status.state, 'operational');
  assert.equal(by.clinch.status.days.length, 90);
  assert.equal(by.clinch.tile.conferences[0].seeds[0].abbr, 'KC');
  assert.equal(by.cantina.tile.dish.photo, '/api/cantina/photo?d=249312');
  assert.equal(by.pulse.status.state, 'operational');
  // Aale Spiele, TCGSL, Schätzle, Vollmond, Kritzle, CDNMS, Stichle, Stammtisch, Würfle, Yksi, Skibbo, Randomiser, CurveExtreme, PokeProxy, Pitcher, Fundus, Linea, Wichtle, Continuum, Täterle, Mememaker, Rewind, Verso, Encore and Werkling count towards Pulse's total, but the fixture predates their checks: no status yet.
  assert.equal(by.pulse.tile.of, 32);
  assert.equal(by.pulse.tile.up, 5);
  assert.equal(by['aale-spiele'].status, null);
  // The games Aale Spiele shows, from its /games.json, drawings included.
  assert.equal(by['aale-spiele'].tile.games.length, 20);
  assert.deepEqual(Object.keys(by['aale-spiele'].tile.games[0]), ['slug', 'name', 'host', 'ground', 'ink', 'spark', 'mark']);
  assert.equal(by['aale-spiele'].tile.stale, false);
  assert.equal(by['aale-spiele'].writeup, 'https://ewolution.cloud/aale-spiele/');
  assert.equal(by.tcgsl.status, null);
  assert.equal(by.tcgsl.tile, null);
  assert.equal(by.tcgsl.writeup, 'https://ewolution.cloud/tcgsl/');
  assert.equal(by.schaetzle.status, null);
  assert.equal(by.schaetzle.tile, null);
  assert.equal(by.schaetzle.writeup, 'https://ewolution.cloud/schaetzle/');
  assert.equal(by.vollmond.status, null);
  assert.equal(by.vollmond.tile, null);
  assert.equal(by.vollmond.writeup, 'https://ewolution.cloud/vollmond/');
  assert.equal(by.kritzle.status, null);
  assert.equal(by.kritzle.tile, null);
  assert.equal(by.kritzle.writeup, 'https://ewolution.cloud/kritzle/');
  assert.equal(by.cdnms.status, null);
  assert.equal(by.cdnms.tile, null);
  assert.equal(by.cdnms.writeup, 'https://ewolution.cloud/cdnms/');
  assert.equal(by.stichle.status, null);
  assert.equal(by.stichle.tile, null);
  assert.equal(by.stichle.writeup, 'https://ewolution.cloud/stichle/');
  assert.equal(by.stammtisch.status, null);
  assert.equal(by.stammtisch.tile, null);
  assert.equal(by.stammtisch.writeup, 'https://ewolution.cloud/stammtisch/');
  assert.equal(by.wuerfle.status, null);
  assert.equal(by.wuerfle.tile, null);
  assert.equal(by.wuerfle.writeup, 'https://ewolution.cloud/wuerfle/');
  assert.equal(by.yksi.status, null);
  assert.equal(by.yksi.tile, null);
  assert.equal(by.yksi.writeup, 'https://ewolution.cloud/yksi/');
  assert.equal(by.skibbo.status, null);
  assert.equal(by.skibbo.tile, null);
  assert.equal(by.skibbo.writeup, 'https://ewolution.cloud/skibbo/');
  assert.equal(by.randomiser.status, null);
  assert.equal(by.randomiser.tile, null);
  assert.equal(by.randomiser.writeup, 'https://ewolution.cloud/randomiser/');
  assert.equal(by.curveextreme.url, 'https://curveextreme.ewolution.cloud/');
  assert.equal(by.curveextreme.status, null);
  assert.equal(by.curveextreme.tile, null);
  assert.equal(by.curveextreme.writeup, 'https://ewolution.cloud/curveextreme/');
  assert.equal(by.pokeproxy.url, 'https://pokeproxy.ewolution.cloud/');
  assert.equal(by.pokeproxy.status, null);
  assert.equal(by.pokeproxy.tile, null);
  assert.equal(by.pokeproxy.writeup, 'https://ewolution.cloud/pokeproxy/');
  assert.equal(by.pitcher.url, 'https://pitcher.ewolution.cloud/');
  assert.equal(by.pitcher.status, null);
  assert.equal(by.pitcher.tile, null);
  assert.equal(by.pitcher.writeup, 'https://ewolution.cloud/pitcher/');
  assert.equal(by.fundus.url, 'https://fundus.ewolution.cloud/');
  assert.equal(by.fundus.status, null);
  assert.equal(by.fundus.tile, null);
  assert.equal(by.fundus.writeup, 'https://ewolution.cloud/fundus/');
  assert.equal(by.linea.url, 'https://linea.ewolution.cloud/');
  assert.equal(by.linea.status, null);
  assert.equal(by.linea.tile, null);
  assert.equal(by.linea.writeup, 'https://ewolution.cloud/linea/');
  assert.equal(by.wichtle.url, 'https://wichtle.ewolution.cloud/');
  assert.equal(by.wichtle.status, null);
  assert.equal(by.wichtle.tile, null);
  assert.equal(by.wichtle.writeup, 'https://ewolution.cloud/wichtle/');
  // Verso is private: everyone sees it, in its own group, and it has no write-up on the landing.
  assert.equal(by.verso.audience, 'private');
  assert.equal(by.verso.url, 'https://verso.ewolution.cloud/');
  assert.equal(by.verso.writeup, null);
  assert.equal(by.verso.status, null);
  // So is Encore, behind Cloudflare Access.
  assert.equal(by.encore.audience, 'private');
  assert.equal(by.encore.url, 'https://encore.ewolution.cloud/');
  assert.equal(by.encore.writeup, null);
  // And Werkling, its mentor pages behind Access, from a private repo: no Source link.
  assert.equal(by.werkling.audience, 'private');
  assert.equal(by.werkling.url, 'https://werkling.ewolution.cloud/');
  assert.equal(by.werkling.repo, null);
  assert.equal(by.werkling.writeup, null);
  // And Häusle: open to anyone, but the house is each visitor's own, kept on their device.
  assert.equal(by.haeusle.audience, 'private');
  assert.equal(by.haeusle.url, 'https://haeusle.ewolution.cloud/');
  assert.equal(by.haeusle.writeup, null);
  assert.equal(by.pulse.tile.ticks.length, 90);
  assert.equal(by.planum.tile, null);
  assert.equal(by.axioma.repo, null);
  // Nothing about the owner's apps, and no LAN address anywhere.
  const text = JSON.stringify(doc);
  assert.doesNotMatch(text, /"slug":"(census|folio|dashboard)"|census\.ewolution|folio\.ewolution|dashboard\.ewolution|Census|Folio|Dashboard/);
  assert.doesNotMatch(text, /\.lan|192\.168/);
});

test('the owner, signed in, also sees Census, Folio and Dashboard', async () => {
  const login = await fetch(`${base}/login`, { headers: { 'cf-access-jwt-assertion': 'good' }, redirect: 'manual' });
  assert.equal(login.status, 303);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const doc = await (await fetch(`${base}/api/apps`, { headers: { cookie } })).json();
  assert.deepEqual(doc.viewer, { email: 'owner@example.com' });
  const owner = doc.apps.filter((a) => a.audience === 'owner');
  assert.deepEqual(
    owner.map((a) => a.slug),
    ['census', 'folio', 'dashboard'],
  );
  assert.equal(owner.find((a) => a.slug === 'folio').url, null);
});

test("the dish photo comes through Cantina's proxy, and only the featured dish's", async () => {
  await fetch(`${base}/api/apps`);
  const ok = await fetch(`${base}/api/cantina/photo?d=249312`);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('content-type'), 'image/jpeg');
  assert.deepEqual(Buffer.from(await ok.arrayBuffer()), JPEG);
  assert.ok(requested.some((r) => r.startsWith('cantina.lan/img/KMSLiveRessources/')));
  assert.equal((await fetch(`${base}/api/cantina/photo?d=1`)).status, 404);
  assert.equal((await fetch(`${base}/api/cantina/photo`)).status, 404);
});

test('unknown API paths are 404, writes are 405, the rest is not the API', async () => {
  assert.equal((await fetch(`${base}/api/nope`)).status, 404);
  assert.equal((await fetch(`${base}/api/apps`, { method: 'POST' })).status, 405);
  assert.equal((await fetch(`${base}/clinch`)).status, 418);
});

test('apps that are down upstream still list, without tile data', async () => {
  const api = createApi(readConfig({ ATRIUM_CLINCH: 'http://down.lan', ATRIUM_CANTINA: 'http://down.lan', ATRIUM_PULSE: 'http://down.lan', ATRIUM_AALE: 'http://down.lan' }), {
    fetch: async () => {
      throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
    },
    now: () => NOW,
  });
  const s = http.createServer(async (req, res) => void (await api(req, res)));
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const warn = console.warn;
  console.warn = () => {};
  try {
    const doc = await (await fetch(`http://127.0.0.1:${s.address().port}/api/apps`)).json();
    assert.equal(doc.login, false);
    // The public apps and the two private ones, Verso and Encore; the owner's stay hidden.
    assert.equal(doc.apps.length, 33);
    assert.equal(doc.status.overall, 'unknown');
    assert.ok(doc.apps.every((a) => a.tile === null));
    assert.equal(doc.apps.find((a) => a.slug === 'pulse').status.state, 'unknown');
  } finally {
    console.warn = warn;
    s.close();
  }
});
