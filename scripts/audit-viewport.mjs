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

// Contrast audit on the homepage, both themes: every measured element must
// clear WCAG AA (4.5:1; 3:1 for large display/stat text). Alpha-blends
// translucent foregrounds over the effective background so muted labels are
// measured honestly. Guards against the scoped-CSS extraction bug where an
// orphaned parent rule painted a dark child root under dark child text.
const CONTRAST_CASES = [
  ['hero headline', '.hp-hero-title', 3.0],
  ['hero ticker', '.hp-ticker', 3.0],
  ['hero lede', '.hp-hero-lede', 4.5],
  ['hero primary CTA', '.hp-hero-actions .g-cta', 4.5],
  ['stats number', '.hp-stat-num', 3.0],
  ['stats label', '.hp-stat-label', 4.5],
  ['suite card title', '.hp-sw-header h3', 4.5],
  ['suite card text', '.hp-sw-card p', 4.5],
  ['active code tab', '.hp-code-tab.active', 4.5],
  ['CTA section title', '.hp-cta-title', 3.0],
];
const home = await browser.newPage({ viewport: { width: 1280, height: 900 } });
for (const theme of ['light', 'dark']) {
  await home.goto(base + '/', { waitUntil: 'networkidle', timeout: 45000 });
  if (theme === 'dark') {
    await home.evaluate(() => document.documentElement.classList.add('dark'));
    await home.waitForTimeout(450); // let 250ms CSS theme transitions settle
  }
  const results = await home.evaluate((cases) => {
    const parseRgb = (s) => {
      const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null;
    };
    const blend = (fg, bg) => {
      const a = fg[3];
      return [
        Math.round(fg[0] * a + bg[0] * (1 - a)),
        Math.round(fg[1] * a + bg[1] * (1 - a)),
        Math.round(fg[2] * a + bg[2] * (1 - a)),
      ];
    };
    const lum = ([r, g, b]) => {
      const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const cr = (a, b) => { const [la, lb] = [lum(a), lum(b)]; return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
    const effectiveBg = (el) => {
      let cur = el;
      while (cur && cur !== document.documentElement) {
        const cs = getComputedStyle(cur);
        const bg = parseRgb(cs.backgroundColor);
        if (bg && bg[3] > 0.5) return bg;
        if (cs.backgroundImage && cs.backgroundImage.includes('gradient')) return [35, 55, 82, 1];
        cur = cur.parentElement;
      }
      return parseRgb(getComputedStyle(document.body).backgroundColor) || [255, 255, 255, 1];
    };
    return cases.map(([name, sel, min]) => {
      const el = document.querySelector(sel);
      if (!el) return { name, sel, min, ratio: null };
      const fg = parseRgb(getComputedStyle(el).color);
      const bg = effectiveBg(el);
      if (!fg || !bg) return { name, sel, min, ratio: null };
      return { name, sel, min, ratio: cr(blend(fg, bg), bg) };
    });
  }, CONTRAST_CASES);
  for (const { name, sel, min, ratio } of results) {
    checked++;
    if (ratio === null || ratio < min) {
      bad++;
      console.log(`FAIL ${theme} contrast — ${name} (${sel}): ${ratio === null ? 'missing' : ratio.toFixed(2) + ':1'} (min ${min}:1)`);
      if (shotDir) await home.screenshot({ path: resolve(shotDir, `contrast-${theme}.png`) });
    }
  }
}
await home.close();

await browser.close();
console.log(bad === 0 ? `viewport audit: ${checked} checks PASS (overflow, nav clip, WCAG contrast light+dark)` : `viewport audit: ${bad}/${checked} FAILED`);
process.exit(bad ? 1 : 0);
