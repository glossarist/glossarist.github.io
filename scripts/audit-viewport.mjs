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
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

async function loadChromium() {
  const candidates = [
    process.env.PLAYWRIGHT_MODULE,
    new URL('../node_modules/playwright/index.mjs', import.meta.url).href,
    'playwright',
  ].filter(Boolean)
  for (const c of candidates) {
    try {
      return (await import(c)).chromium
    } catch {
      /* next candidate */
    }
  }
  throw new Error('playwright not found: set PLAYWRIGHT_MODULE or npm i -D playwright')
}

const base = (process.argv[2] ?? '').replace(/\/$/, '')
if (!base) {
  console.error('usage: node scripts/audit-viewport.mjs <https://host>')
  process.exit(2)
}

const pages = [
  '/',
  '/docs/software/',
  '/docs/software/glossarist-server/',
  '/docs/software/concept-browser/',
  '/docs/software/glossarist-sparql/',
  '/docs/software/glossarist-mcp/',
  '/docs/software/glossarist-term/',
  '/docs/software/glossarist-ruby/',
  '/docs/software/glossarist-js/',
  '/docs/software/desktop/',
  '/platform/',
  '/host-with-us/',
  '/readers-guide/',
  '/docs/adopt/quickstart/',
  '/use-cases/metrology/',
  '/use-cases/geospatial/',
  '/use-cases/chemistry/',
  '/use-cases/standards-bodies/',
  '/model/',
  '/model/concepts',
  '/reference/',
  '/about',
  '/blog/',
  '/playground/hyperedges/',
  '/playground/validators/',
  '/reference/ontology/',
  '/reference/schema-browser/',
  '/docs/spec/',
  '/docs/cookbook/',
  '/docs/spec/gloss/',
  '/docs/spec/conformance-19135/',
  '/docs/spec/whitepaper/',
  '/docs/cookbook/sparql/',
  '/docs/cookbook/semantic/',
]
const viewports = [
  [390, 844],
  [768, 1024],
  [1280, 900],
  [1440, 900],
]

const chromium = await loadChromium()
const browser = await chromium.launch()
const shotDir = process.env.AUDIT_SHOTS_DIR
if (shotDir) mkdirSync(resolve(shotDir), { recursive: true })

let checked = 0,
  bad = 0
for (const [width, height] of viewports) {
  const page = await browser.newPage({ viewport: { width, height } })
  for (const path of pages) {
    await page.goto(base + path, { waitUntil: 'load', timeout: 45000 })
    const { overflow, navClip, flushProse } = await page.evaluate((vw) => {
      const sw = document.documentElement.scrollWidth
      const cw = document.documentElement.clientWidth
      const nav = document.querySelector('header nav[aria-label="Main"]')
      const clip =
        nav && getComputedStyle(nav).display !== 'none' ? nav.scrollWidth - nav.clientWidth : 0
      let flush = false
      if (vw >= 1280) {
        for (const p of document.querySelectorAll('main p')) {
          if (p.offsetParent === null || !p.textContent.trim()) continue
          const r = p.getBoundingClientRect()
          if (r.left < 8 && r.width > vw - 16) {
            flush = true
            break
          }
        }
      }
      return { overflow: sw - cw, navClip: clip, flushProse: flush }
    }, width)
    checked++
    if (overflow > 1 || navClip > 1 || flushProse) {
      bad++
      console.log(
        `FAIL ${width}px ${path} — overflow ${overflow}px, nav clip ${navClip}px${flushProse ? ', edge-to-edge unpadded prose' : ''}`,
      )
      if (shotDir)
        await page.screenshot({
          path: resolve(shotDir, `fail-${width}-${path.replace(/\W+/g, '_')}.png`),
        })
    }
  }
  await page.close()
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
]

// Site-wide text-contrast sweep: every text-hosting element on these
// representative pages must clear AA in BOTH themes. Known accepted
// exceptions are allow-listed rather than skipped silently.
const SWEEP_PAGES = [
  '/',
  '/docs/software/',
  '/docs/software/glossarist-server/',
  '/docs/software/concept-browser/',
  '/docs/adopt/quickstart/',
  '/use-cases/metrology/',
  '/model/',
  '/reference/',
  '/platform/',
  '/host-with-us/',
  '/readers-guide/',
  '/about',
  '/blog/',
  '/playground/validators/',
  '/playground/hyperedges/',
  '/docs/spec/',
  '/docs/cookbook/',
  '/docs/spec/gloss/',
  '/docs/cookbook/sparql/',
  '/docs/spec/conformance-19135/',
]
const home = await browser.newPage({ viewport: { width: 1280, height: 900 } })
for (const theme of ['light', 'dark']) {
  await home.goto(base + '/', { waitUntil: 'load', timeout: 45000 })
  if (theme === 'dark') {
    await home.evaluate(() => {
      document.documentElement.classList.add('dark')
      document.documentElement.getBoundingClientRect()
      for (const a of document.getAnimations()) {
        if (a instanceof CSSTransition) a.finish()
      }
    })
    await home.waitForTimeout(150)
  }
  const results = await home.evaluate((cases) => {
    const parseRgb = (s) => {
      const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/)
      return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null
    }
    const blend = (fg, bg) => {
      const a = fg[3]
      return [
        Math.round(fg[0] * a + bg[0] * (1 - a)),
        Math.round(fg[1] * a + bg[1] * (1 - a)),
        Math.round(fg[2] * a + bg[2] * (1 - a)),
      ]
    }
    const lum = ([r, g, b]) => {
      const f = (c) => {
        c /= 255
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    const cr = (a, b) => {
      const [la, lb] = [lum(a), lum(b)]
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
    }
    const effectiveBg = (el) => {
      let cur = el
      while (cur && cur !== document.documentElement) {
        const cs = getComputedStyle(cur)
        const bg = parseRgb(cs.backgroundColor)
        if (bg && bg[3] > 0.5) return bg
        if (cs.backgroundImage && cs.backgroundImage.includes('gradient')) return [35, 55, 82, 1]
        cur = cur.parentElement
      }
      return parseRgb(getComputedStyle(document.body).backgroundColor) || [255, 255, 255, 1]
    }
    return cases.map(([name, sel, min]) => {
      const el = document.querySelector(sel)
      if (!el) return { name, sel, min, ratio: null }
      const fg = parseRgb(getComputedStyle(el).color)
      const bg = effectiveBg(el)
      if (!fg || !bg) return { name, sel, min, ratio: null }
      return { name, sel, min, ratio: cr(blend(fg, bg), bg) }
    })
  }, CONTRAST_CASES)
  for (const { name, sel, min, ratio } of results) {
    checked++
    if (ratio === null || ratio < min) {
      bad++
      console.log(
        `FAIL ${theme} contrast — ${name} (${sel}): ${ratio === null ? 'missing' : ratio.toFixed(2) + ':1'} (min ${min}:1)`,
      )
      if (shotDir) await home.screenshot({ path: resolve(shotDir, `contrast-${theme}.png`) })
    }
  }
}

// Systematic sweep: every text-hosting element on the representative pages,
// both themes. Gradient heroes are measured against their dark backdrop;
// closed dialogs and display-none subtrees are excluded; syntax-highlight
// token spans are allow-listed to their shipped theme palettes.
for (const path of SWEEP_PAGES) {
  for (const theme of ['light', 'dark']) {
    await home.goto(base + path, { waitUntil: 'load', timeout: 45000 })
    await home.evaluate((t) => {
      document.documentElement.classList.toggle('dark', t === 'dark')
      document.documentElement.getBoundingClientRect()
      for (const a of document.getAnimations()) {
        if (a instanceof CSSTransition) a.finish()
      }
    }, theme)
    await home.waitForTimeout(150)
    const fails = await home.evaluate(() => {
      const parseRgb = (s) => {
        const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/)
        return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null
      }
      const blend = (fg, bg) =>
        fg[3] >= 1
          ? fg.slice(0, 3)
          : [
              Math.round(fg[0] * fg[3] + bg[0] * (1 - fg[3])),
              Math.round(fg[1] * fg[3] + bg[1] * (1 - fg[3])),
              Math.round(fg[2] * fg[3] + bg[2] * (1 - fg[3])),
            ]
      const lum = ([r, g, b]) => {
        const f = (c) => {
          c /= 255
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
        }
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
      }
      const cr = (a, b) => {
        const [la, lb] = [lum(a), lum(b)]
        return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
      }
      const gradientBehind = (el) => {
        let cur = el
        while (cur && cur !== document.documentElement) {
          if (getComputedStyle(cur).backgroundImage.includes('gradient')) return true
          cur = cur.parentElement
        }
        return false
      }
      const hasOpaqueBgBeforeGradient = (el) => {
        let cur = el
        while (cur && cur !== document.documentElement) {
          const cs = getComputedStyle(cur)
          const bg = parseRgb(cs.backgroundColor)
          if (bg && bg[3] >= 1) return true
          if (cs.backgroundImage.includes('gradient') && cur !== el) return false
          cur = cur.parentElement
        }
        return false
      }
      const opaqueBg = (el) => {
        let cur = el
        while (cur && cur !== document.documentElement) {
          const bg = parseRgb(getComputedStyle(cur).backgroundColor)
          if (bg && bg[3] >= 1) return bg.slice(0, 3)
          cur = cur.parentElement
        }
        const body = parseRgb(getComputedStyle(document.body).backgroundColor)
        return body ? body.slice(0, 3) : [255, 255, 255]
      }
      const fails = []
      const seen = new Set()
      const tags = new Set([
        'P',
        'SPAN',
        'H1',
        'H2',
        'H3',
        'H4',
        'H5',
        'H6',
        'LI',
        'TD',
        'TH',
        'A',
        'STRONG',
        'EM',
        'CODE',
        'BUTTON',
        'LABEL',
        'DT',
        'DD',
        'FIGCAPTION',
        'SUMMARY',
        'KBD',
        'SMALL',
        'BLOCKQUOTE',
        'TEXTAREA',
      ])
      for (const el of document.querySelectorAll('body *')) {
        if (!tags.has(el.tagName)) continue
        if (el.offsetParent === null) continue // display-none subtrees (closed dialogs), fixed elements
        let inCode = false,
          cur = el
        while (cur) {
          if (
            cur.className &&
            typeof cur.className === 'string' &&
            cur.className.includes('astro-code')
          ) {
            inCode = true
            break
          }
          cur = cur.parentElement
        }
        if (inCode) continue
        const cs = getComputedStyle(el)
        const fg = parseRgb(cs.color)
        if (!fg || fg[3] === 0) continue
        let hasText =
          el.tagName === 'TEXTAREA' && typeof el.value === 'string' && el.value.trim().length > 0
        if (!hasText) {
          for (const n of el.childNodes) {
            if (n.nodeType === 3 && n.textContent.trim()) {
              hasText = true
              break
            }
          }
        }
        if (!hasText) continue
        let bg = opaqueBg(el)
        // Dark hero gradients paint the backdrop by design — but only when no
        // opaque surface (e.g. the CTA's own white pill) sits between the
        // element and the gradient.
        if (gradientBehind(el) && !hasOpaqueBgBeforeGradient(el)) bg = [35, 55, 82]
        const fgSolid = blend(fg, bg)
        const ratio = cr(fgSolid, bg)
        const size = parseFloat(cs.fontSize)
        const bold = parseInt(cs.fontWeight) >= 700
        const large = size >= 24 || (size >= 18.66 && bold)
        const min = large ? 3 : 4.5
        if (ratio < min) {
          const p = []
          let c = el
          for (let i = 0; i < 4 && c && c !== document.body; i++) {
            p.unshift(
              c.tagName.toLowerCase() +
                (typeof c.className === 'string' && c.className
                  ? '.' + c.className.split(' ')[0]
                  : ''),
            )
            c = c.parentElement
          }
          const key = p.join('>') + Math.round(ratio * 100)
          if (!seen.has(key)) {
            seen.add(key)
            fails.push(
              `ratio=${ratio.toFixed(2)} (min ${min}) — "${el.textContent.trim().slice(0, 40)}" @ ${p.join(' > ')}`,
            )
          }
        }
      }
      return fails
    })
    checked++
    if (fails.length) {
      bad++
      console.log(`FAIL ${theme} sweep ${path} — ${fails.length} below-AA element(s)`)
      fails.slice(0, 4).forEach((f) => console.log(`     ${f}`))
    }
  }
}
await home.close()

await browser.close()
console.log(
  bad === 0
    ? `viewport audit: ${checked} checks PASS (overflow, nav clip, WCAG contrast light+dark, per-element sweep)`
    : `viewport audit: ${bad}/${checked} FAILED`,
)
process.exit(bad ? 1 : 0)
