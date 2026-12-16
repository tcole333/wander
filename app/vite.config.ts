import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';
import { articles } from './scripts/articles.ts';
import { labReports } from './e2e/lab/reports.ts';
import { DISK_INPUTS } from './scripts/diskInputs.ts';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig({
  // labReports: the dev server writes what lab pages post to build/lab/ (e2e/lab/reports.ts).
  plugins: [articles(), labReports()],
  resolve: {
    alias: { '@shared': fileURLToPath(new URL('../shared', import.meta.url)) },
  },
  // shared/ sits outside app/, so the dev server must be allowed to read the repo root.
  server: { fs: { allow: [repoRoot] } },
  // At startup the dev server scans the app's pages, the dev pages and the test pages (e2e/*.html)
  // and bundles what they import: a cold server that met a new import mid-test would re-optimize
  // and reload that page, and every CI e2e shard starts a cold one.
  optimizeDeps: { entries: ['*.html', 'energy/index.html', 'e2e/*.html'] },
  build: {
    // The globe runtime is shared by the lobby and the journal. Keep the journal's
    // readings out of the initial lobby download.
    chunkSizeWarningLimit: 1500,
    // The credits page and Pages' 404 are plain HTML and CSS, sharing the app's hashed fonts.
    rolldownOptions: {
      input: {
        main: 'index.html',
        energy: 'energy/index.html',
        credits: 'credits.html',
        notFound: '404.html',
      },
    },
    // The bundled packages' licenses, which the credits page links to.
    license: { fileName: 'licenses.txt' },
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    // One budget here and on CI. On a quiet Mac every test on the default budget finishes within
    // 1.5 s, but other work on the Mac slows them 5-15 times: with Vitest's 5 s, 1 of 15 full
    // runs passed at load 22-65, and with 60 s, 6 of 6 at load 32-43. A mirror sweep's hook ran
    // past 120 s at load 75-110.
    testTimeout: 60_000,
    hookTimeout: 300_000,
    // Watch mode runs the whole suite when an input tests read from disk changes
    // (scripts/diskInputs.ts).
    forceRerunTriggers: [
      ...configDefaults.forceRerunTriggers,
      ...DISK_INPUTS.map((glob) => `**/${glob}`),
    ],
  },
});
