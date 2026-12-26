// What Folio's browser-test runner needs to know about Atrium (folio/e2e/README.md). From development/:
//   node folio/e2e/run.mjs atrium            [--grep words] [--browser webkit]
// Local only, never in CI. The apps the tiles read are a stand-in here (the unit tests' fixtures,
// with the menu's and the uptime's days moved to now), and the owner's cookie is signed with a secret made up below.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import http from 'node:http';

const fixture = (name) => readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8');
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
/** Every date in a document moved by the days between its `last` and today. */
const moved = (text, last) => {
  const by = Math.round((Date.parse(day(Date.now())) - Date.parse(last)) / 864e5);
  return text.replace(/"(\d{4}-\d\d-\d\d)"/g, (_, d) => `"${day(Date.parse(d) + by * 864e5)}"`);
};
const menu = JSON.parse(fixture('cantina-menu.json'));
const pulse = JSON.parse(fixture('pulse-status.json'));
const lastDay = pulse.services.flatMap((s) => (s.days ?? []).map((d) => d.date)).sort().at(-1);
const answers = {
  '/api/snapshot': fixture('clinch-snapshot.json'),
  '/api/menu': moved(JSON.stringify(menu), [...menu.days].sort()[0]),
  '/api/status': moved(JSON.stringify({ ...pulse, generatedAt: Date.now() }), lastDay ?? day(Date.now())),
  '/games.json': fixture('aale-games.json'),
};
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const apps = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname.startsWith('/img/')) return res.writeHead(200, { 'content-type': 'image/png' }).end(PIXEL);
  res.writeHead(answers[pathname] ? 200 : 404, { 'content-type': 'application/json' }).end(answers[pathname] ?? '{}');
});
await new Promise((resolve) => apps.listen(0, '127.0.0.1', resolve));
apps.unref();
const lan = `http://127.0.0.1:${apps.address().port}`;

const SECRET = 'only-for-these-tests-'.repeat(2);
const payload = Buffer.from(JSON.stringify({ email: 'owner@example.com', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
const OWNER = `${payload}.${createHmac('sha256', SECRET).update(payload).digest('base64url')}`;

const tile = (page, slug) => page.locator(`.tile[data-slug="${slug}"]`);
async function wall(t, options = {}) {
  const page = await t.page({ ...t.DESK, ...options });
  await page.goto(t.base);
  await tile(page, 'clinch').waitFor();
  return page;
}
const y = (page) => page.evaluate(() => Math.round(scrollY));

export default {
  start: {
    env: ({ port }) => ({
      PORT: String(port),
      ATRIUM_CLINCH: lan,
      ATRIUM_CANTINA: lan,
      ATRIUM_PULSE: lan,
      ATRIUM_AALE: lan,
      ATRIUM_ACCESS_TEAM: 'team.example',
      ATRIUM_ACCESS_AUD: 'aud',
      ATRIUM_SESSION_SECRET: SECRET,
    }),
  },
  align: ['.bar', 'main'],
  pages: [
    { name: 'wall', path: '/', ready: '.tile[data-slug="clinch"], .app[href="/clinch"]' },
    { name: 'app', path: '/clinch', ready: '[data-stage]' },
    { name: 'canteen', path: '/cantina', ready: '[data-stage]' },
  ],
  storage: [
    { key: 'atrium:last', value: { generatedAt: 1, login: false, viewer: null, status: { overall: 'operational', checkedAt: 1 }, apps: [] } },
    { key: 'atrium:layout', value: 'icons' },
  ],
  langKey: 'ewo:lang',
  // Two games on Aale Spiele's tile are called by their address.
  sameWords: /^(travle\.earth|impromptu\.fun|React · TypeScript|Svelte · Node)$/,
  sheets: [
    { name: 'settings', opener: (page) => page.locator('ewo-settings-button button') },
    { name: 'search', opener: (page) => page.locator('button.search') },
  ],

  tests: {
    'the arrows keep the pick in sight in a long list': async (t) => {
      const page = await wall(t);
      await page.keyboard.press('/');
      await page.locator('dialog[open] li').first().waitFor();
      for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(150);
      const out = await page.evaluate(() => {
        const list = document.querySelector('#palette-list').getBoundingClientRect();
        const at = document.querySelector('#palette-list .sel').getBoundingClientRect();
        return Math.max(at.bottom - list.bottom, list.top - at.top);
      });
      assert.ok(out <= 1, `${Math.round(out)} px out of sight`);
    },
    'a held Enter opens one app': async (t) => {
      const page = await wall(t);
      await page.evaluate(() => {
        window.opened = [];
        window.open = (url) => (window.opened.push(url), null);
      });
      await page.locator('button.search').focus();
      await page.keyboard.press('Enter');
      await page.locator('dialog[open] input').fill('fermata');
      for (let i = 0; i < 6; i++) await page.keyboard.down('Enter');
      await page.keyboard.up('Enter');
      assert.equal(await page.evaluate(() => window.opened.length), 1);
      assert.equal(await page.locator('dialog[open]').count(), 0);
    },
    'Escape in Settings closes Settings, not the app’s page': async (t) => {
      const page = await t.page(t.DESK);
      await page.goto(`${t.base}/clinch`);
      await page.locator('[data-stage]').waitFor();
      await page.locator('ewo-settings-button button').click();
      await page.waitForTimeout(500);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      assert.equal(new URL(page.url()).pathname, '/clinch');
      await page.keyboard.press('Escape');
      await tile(page, 'clinch').waitFor();
    },
    'the wall is where it was after Back, and at the top from the name': async (t) => {
      const page = await wall(t);
      await page.evaluate(() => scrollTo(0, 1200));
      await page.waitForTimeout(300);
      const at = await y(page);
      const open = async () => {
        await tile(page, 'linea').locator('a.name').evaluate((el) => el.click());
        await page.locator('[data-stage]').waitFor();
        assert.equal(await y(page), 0);
      };
      await open();
      await page.goBack();
      await tile(page, 'clinch').waitFor();
      await page.waitForTimeout(300);
      assert.ok(Math.abs((await y(page)) - at) < 5, `${await y(page)} instead of ${at} after Back`);
      await open();
      await page.locator('a.back').click();
      await page.waitForTimeout(300);
      assert.ok(Math.abs((await y(page)) - at) < 5, `${await y(page)} instead of ${at} after All apps`);
      await open();
      await page.evaluate(() => scrollTo(0, 400));
      await page.waitForTimeout(300);
      await page.locator('a.mark').evaluate((el) => el.click());
      await tile(page, 'clinch').waitFor();
      await page.waitForTimeout(200);
      assert.equal(await y(page), 0);
    },
    'a device whose clock is wrong still sees fresh numbers as fresh': async (t) => {
      const page = await t.page(t.DESK);
      await page.addInitScript(() => {
        const now = Date.now;
        Date.now = () => now() + 10 * 60_000;
      });
      await page.goto(t.base);
      await tile(page, 'clinch').waitFor();
      await page.waitForTimeout(400);
      const facts = await page.locator('.facts').innerText();
      assert.match(facts, /checked/i, facts);
    },
    'yesterday’s copy says which day it is from': async (t) => {
      const first = await wall(t);
      const kept = await first.evaluate(() => JSON.parse(localStorage.getItem('atrium:last')));
      const then = Date.now() - 2 * 864e5;
      t.quiet(/Failed to load resource|Load failed|access control/);
      const page = await t.page({ ...t.DESK, storage: { 'atrium:last': JSON.stringify({ ...kept, generatedAt: then, at: then }) } });
      await page.route('**/api/apps', (route) => route.abort());
      await page.goto(t.base);
      const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', day: 'numeric', month: 'short' }).format(then);
      await page.getByText(`Last known, ${date}`).waitFor();
    },
    'the next dish has its picture, though the last one’s didn’t come': async (t) => {
      const page = await t.page(t.DESK);
      t.quiet(/Failed to load resource|Load failed/);
      let dish = 1;
      await page.route('**/api/apps', async (route) => {
        const doc = await (await route.fetch()).json();
        doc.apps.find((a) => a.slug === 'cantina').tile.dish.photo = `/api/cantina/photo?d=${dish}`;
        await route.fulfill({ json: doc });
      });
      await page.route('**/api/cantina/photo*', (route) => (route.request().url().endsWith('=1') ? route.fulfill({ status: 404 }) : route.fulfill({ contentType: 'image/png', body: PIXEL })));
      await page.goto(`${t.base}/cantina`);
      await page.locator('.plate .f0').first().waitFor();
      dish = 2;
      await page.evaluate(() => dispatchEvent(new Event('online')));
      await page.locator('.plate img').waitFor();
    },
    'the icons are there offline after the first visit': async (t) => {
      const page = await wall(t, { worker: true });
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
        const has = async () => (await caches.match('/apps/linea.svg')) !== undefined;
        for (let i = 0; i < 40 && !(await has()); i++) await new Promise((r) => setTimeout(r, 100));
        if (!(await has())) throw new Error('no icon kept');
      });
    },
    'the bar has room for its switch on a narrow phone': async (t) => {
      const page = await wall(t, { lang: 'de', viewport: { width: 320, height: 568 } });
      const cut = await page.locator('.tools > ewo-segmented').evaluate((el) => {
        const root = el.shadowRoot ?? el;
        return Math.max(...[...root.querySelectorAll('*')].map((x) => x.scrollWidth - x.clientWidth).filter(Number.isFinite), 0);
      });
      const search = await page.locator('button.search').boundingBox();
      assert.ok(cut <= 1, `the switch is ${cut} px too narrow`);
      assert.ok(search.width >= 30, `the search button is ${search.width} px wide`);
    },
    'the owner sees their own group, a guest never does': async (t) => {
      const guest = await wall(t);
      assert.equal(await tile(guest, 'census').count(), 0);
      const page = await t.page(t.DESK);
      await page.context().addCookies([{ name: 'atrium_session', value: OWNER, url: t.base }]);
      await page.goto(t.base);
      await tile(page, 'census').waitFor();
      await page.getByText('Sign out').waitFor();
      const kept = await page.evaluate(() => localStorage.getItem('atrium:last'));
      assert.doesNotMatch(kept, /census\.ewolution|owner@example/, 'the owner’s apps are kept on the device');
    },
  },
};
