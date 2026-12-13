#!/usr/bin/env node
/**
 * Viewport audit: loads key pages at phone/tablet/laptop/desktop widths in a
 * real browser and fails if any page overflows horizontally or the desktop
 * nav clips its items.
 *
 *   node scripts/audit-viewport.mjs http://localhost:4321
 *   node scripts/audit-viewport.mjs https://www.glossarist.org
 *
 * Run it against `npm run preview` before deploying, or against the live
 * site. Playwright comes from PLAYWRIGHT_MODULE or a local install
 * (`npm i -D playwright && npx playwright install chromium`).
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

async function loadChromium() {
  const candidates = [
    process.env.PLAYWRIGHT_MODULE,
    new URL('../node_modules/playwright/index.mjs', import.meta.url).href,
    'playwright',
  ].filter(Boolean);
  for (const c of candidates) {
    try { return (await import(c)).chromium; } catch { /* next candidate */ }
  }
  throw new Error('playwright not found: set PLAYWRIGHT_MODULE or npm i -D playwright');
}

const base = (process.argv[2] ?? '').replace(/\/$/, '');
if (!base) { console.error('usage: node scripts/audit-viewport.mjs <https://host>'); process.exit(2); }

const pages = [
  '/', '/docs/software/', '/docs/software/glossarist-server/', '/docs/software/concept-browser/',
  '/docs/software/glossarist-sparql/', '/docs/software/glossarist-mcp/', '/docs/software/glossarist-term/',
  '/docs/software/glossarist-ruby/', '/docs/software/glossarist-js/', '/docs/software/desktop/',
  '/platform/', '/host-with-us/', '/readers-guide/', '/docs/adopt/quickstart/',
  '/use-cases/metrology/', '/use-cases/geospatial/', '/use-cases/chemistry/', '/use-cases/standards-bodies/',
  '/model/', '/model/concepts', '/reference/', '/about', '/blog/',
  '/playground/hyperedges/', '/playground/validators/', '/reference/ontology/', '/reference/schema-browser/',
];
const viewports = [
  [390, 844], [768, 1024], [1280, 900], [1440, 900],
];

const chromium = await loadChromium();
const browser = await chromium.launch();
const shotDir = process.env.AUDIT_SHOTS_DIR;
if (shotDir) mkdirSync(resolve(shotDir), { recursive: true });

let checked = 0, bad = 0;
for (const [width, height] of viewports) {
  const page = await browser.newPage({ viewport: { width, height } });
  for (const path of pages) {
    await page.goto(base + path, { waitUntil: 'networkidle', timeout: 45000 });
    const { overflow, navClip } = await page.evaluate(() => {
      const sw = document.documentElement.scrollWidth;
      const cw = document.documentElement.clientWidth;
      const nav = document.querySelector('header nav[aria-label="Main"]');
      const clip = nav && getComputedStyle(nav).display !== 'none' ? nav.scrollWidth - nav.clientWidth : 0;
      return { overflow: sw - cw, navClip: clip };
    });
    checked++;
    if (overflow > 1 || navClip > 1) {
      bad++;
      console.log(`FAIL ${width}px ${path} — overflow ${overflow}px, nav clip ${navClip}px`);
      if (shotDir) await page.screenshot({ path: resolve(shotDir, `fail-${width}-${path.replace(/\W+/g, '_')}.png`) });
    }
  }
  await page.close();
}
await browser.close();
console.log(bad === 0 ? `viewport audit: ${checked} page/viewport checks PASS` : `viewport audit: ${bad}/${checked} FAILED`);
process.exit(bad ? 1 : 0);
