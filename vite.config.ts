import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { readFile } from 'node:fs/promises';
// @ts-expect-error plain ESM module shared with the production server
import { createApi, readConfig } from './server/api.mjs';
// @ts-expect-error plain ESM module shared with the production server
import { createCensus } from './server/census.mjs';

// Mount the same API the production server uses, so dev and prod behave identically.
function api(): Plugin {
  const handle = createApi(readConfig(process.env));
  const census = createCensus({ site: 'atrium' });
  const middleware = async (req: any, res: any, next: (error?: unknown) => void) => {
    try {
      if ((await census(req, res)) || (await handle(req, res))) return;
      next();
    } catch (error) {
      next(error);
    }
  };
  return {
    name: 'atrium-api',
    configureServer: (server) => void server.middlewares.use(middleware),
    configurePreviewServer: (server) => void server.middlewares.use(middleware),
  };
}

// public/boot.js runs before the first paint (the language, the splash). As a file it would put a network
// round trip in front of the first pixel, which an installed app shows as a white screen, so the build
// writes it into the page (Fundus's pattern). The server allows it by its hash (server/server.mjs).
function inlineBoot(): Plugin {
  return {
    name: 'atrium-inline-boot',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      async handler(html) {
        const tag = '<script src="/boot.js"></script>';
        if (!html.includes(tag)) throw new Error('index.html no longer loads /boot.js the same way');
        const code = await readFile('public/boot.js', 'utf8');
        if (/<\/script/i.test(code)) throw new Error('boot.js holds a </script and cannot be inlined');
        return html.replace(tag, () => `<script>\n${code.trimEnd()}\n    </script>`);
      },
    },
  };
}

export default defineConfig({
  plugins: [svelte(), api(), inlineBoot()],
  server: { port: 5400, strictPort: true },
  preview: { port: 5401, strictPort: true },
  build: {
    target: 'es2022',
    // Browsers with native light-dark(): the default target makes Lightning CSS resolve the
    // tokens once at :root (Folio's finding), and the page relies on them following the theme.
    cssTarget: ['chrome123', 'safari17.5', 'firefox120'],
  },
});
