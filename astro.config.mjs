import { defineConfig } from 'astro/config'
import vue from '@astrojs/vue'
import sitemap from '@astrojs/sitemap'
import mdx from '@astrojs/mdx'
import pagefind from 'astro-pagefind'
import tailwindcss from '@tailwindcss/vite'
import { unified } from '@astrojs/markdown-remark'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import rehypeAdmonitions from './scripts/rehype-admonitions.mjs'
import rehypeTableScroll from './scripts/rehype-table-scroll.mjs'

// ── Legacy URL redirects ──────────────────────────────────────────────
// The VitePress → Astro migration renamed three route families and dropped
// the `.html` suffix from blog posts. Static hosting cannot issue a real
// 301, so Astro emits meta-refresh redirect pages for these paths.
const legacyRedirects = {
  '/docs/model/': '/model/',
  '/docs/model/concepts': '/model/concepts/',
  '/docs/model/datasets': '/model/datasets/',
  '/docs/model/designations': '/model/designations/',
  '/docs/model/non-verbal': '/model/non-verbal/',
  '/docs/model/relationships': '/model/relationships/',
  '/docs/model/schemas/': '/model/schemas/',
  '/docs/model/sources': '/model/sources/',
  '/docs/model/term-types': '/model/term-types/',

  '/docs/desktop/': '/docs/software/desktop/',
  '/docs/desktop/getting-started/': '/docs/software/desktop/getting-started/',
  '/docs/desktop/getting-started/initial-setup':
    '/docs/software/desktop/getting-started/initial-setup/',
  '/docs/desktop/getting-started/installation':
    '/docs/software/desktop/getting-started/installation/',
  '/docs/desktop/topics/': '/docs/software/desktop/topics/',
  '/docs/desktop/topics/concept-relationships':
    '/docs/software/desktop/topics/concept-relationships/',
  '/docs/desktop/topics/settings': '/docs/software/desktop/topics/settings/',
  '/docs/desktop/topics/synchronization': '/docs/software/desktop/topics/synchronization/',
  '/docs/desktop/tutorials/': '/docs/software/desktop/tutorials/',
  '/docs/desktop/tutorials/create-change-request':
    '/docs/software/desktop/tutorials/create-change-request/',
  '/docs/desktop/tutorials/linking-concepts': '/docs/software/desktop/tutorials/linking-concepts/',
  '/docs/desktop/tutorials/review-change-request':
    '/docs/software/desktop/tutorials/review-change-request/',
  '/docs/desktop/ui/': '/docs/software/desktop/ui/',
  '/docs/desktop/ui/modules/': '/docs/software/desktop/ui/modules/',
  '/docs/desktop/ui/modules/browse': '/docs/software/desktop/ui/modules/browse/',
  '/docs/desktop/ui/modules/create': '/docs/software/desktop/ui/modules/create/',
  '/docs/desktop/ui/modules/edit': '/docs/software/desktop/ui/modules/edit/',
  '/docs/desktop/ui/modules/map': '/docs/software/desktop/ui/modules/map/',
  '/docs/desktop/ui/modules/review': '/docs/software/desktop/ui/modules/review/',
  '/docs/desktop/ui/modules/translate': '/docs/software/desktop/ui/modules/translate/',
  '/docs/desktop/ui/modules/view': '/docs/software/desktop/ui/modules/view/',
  '/docs/desktop/ui/panels/': '/docs/software/desktop/ui/panels/',
  '/docs/desktop/ui/panels/concept-summary': '/docs/software/desktop/ui/panels/concept-summary/',
  '/docs/desktop/ui/panels/item': '/docs/software/desktop/ui/panels/item/',
  '/docs/desktop/ui/panels/language': '/docs/software/desktop/ui/panels/language/',
  '/docs/desktop/ui/panels/my-draft-change-requests':
    '/docs/software/desktop/ui/panels/my-draft-change-requests/',
  '/docs/desktop/ui/panels/relationships': '/docs/software/desktop/ui/panels/relationships/',
  '/docs/desktop/ui/panels/revisions': '/docs/software/desktop/ui/panels/revisions/',
  '/docs/desktop/ui/panels/selected-revision':
    '/docs/software/desktop/ui/panels/selected-revision/',
  '/docs/desktop/ui/panels/sidebar': '/docs/software/desktop/ui/panels/sidebar/',
  '/docs/desktop/ui/panels/top-panel': '/docs/software/desktop/ui/panels/top-panel/',
  '/docs/desktop/ui/widgets/': '/docs/software/desktop/ui/widgets/',
  '/docs/desktop/ui/widgets/file-reveal-button':
    '/docs/software/desktop/ui/widgets/file-reveal-button/',
  '/docs/desktop/ui/widgets/item-id': '/docs/software/desktop/ui/widgets/item-id/',
  '/docs/desktop/ui/widgets/main-module-view':
    '/docs/software/desktop/ui/widgets/main-module-view/',
  '/docs/desktop/ui/widgets/new-draft-change-request-button':
    '/docs/software/desktop/ui/widgets/new-draft-change-request-button/',
  '/docs/desktop/ui/widgets/registry-item-list':
    '/docs/software/desktop/ui/widgets/registry-item-list/',
  '/docs/desktop/ui/widgets/representing-designation':
    '/docs/software/desktop/ui/widgets/representing-designation/',
  '/docs/desktop/ui/widgets/settings-button': '/docs/software/desktop/ui/widgets/settings-button/',
  '/docs/desktop/ui/widgets/sync-button': '/docs/software/desktop/ui/widgets/sync-button/',

  '/docs/standards': '/reference/standards/',
}

// ── Folded news posts ─────────────────────────────────────────────────
// Ten per-version posts were folded into three digests under the news
// editorial policy ("one post, one newsworthy thing, told in full"). The
// originals move to src/content/blog-archive/, outside the blog glob, so
// they no longer build, list or feed. Every published URL form still
// resolves: the clean URL through Astro's `redirects` below, and the
// VitePress-era `.html` URL through the integration further down. Both
// keep the fragment, which points at the post's record in its digest.
const GLOSSARIST_V3_DIGEST = '/blog/2026-12-28-glossarist-v3-concept-model-and-releases/'
const V3_1_TO_ISO_704_DIGEST = '/blog/2026-12-28-concept-model-v3.1-to-iso-704-phase-1/'
const V3_3_DECEMBER_DIGEST = '/blog/2026-12-28-glossarist-v3.3-and-december-suite-releases/'

const foldedBlogPosts = {
  '2026-05-27-concept-model-v3': `${GLOSSARIST_V3_DIGEST}#concept-model-v3`,
  '2026-05-27-concept-browser-0.4': `${GLOSSARIST_V3_DIGEST}#concept-browser-0-4`,
  '2026-05-27-desktop-1.6': `${GLOSSARIST_V3_DIGEST}#desktop-1-6`,
  '2026-05-27-glossarist-js-0.2': `${GLOSSARIST_V3_DIGEST}#glossarist-js-0-2`,
  '2026-05-27-glossarist-ruby-2.8': `${GLOSSARIST_V3_DIGEST}#glossarist-ruby-2-8`,
  '2026-07-05-concept-model-v3.1': `${V3_1_TO_ISO_704_DIGEST}#concept-model-v3-1`,
  '2026-07-30-hyperedges-per-file-storage': `${V3_1_TO_ISO_704_DIGEST}#hyperedges-per-file-storage`,
  '2026-07-31-phase1-iso-704-full-coverage': `${V3_1_TO_ISO_704_DIGEST}#iso-704-phase-1`,
  '2026-12-18-concept-model-v3.3': `${V3_3_DECEMBER_DIGEST}#concept-model-v3-3`,
  '2026-12-19-december-releases': `${V3_3_DECEMBER_DIGEST}#december-suite-releases`,
}

const foldedBlogRedirects = Object.fromEntries(
  Object.entries(foldedBlogPosts).map(([slug, target]) => [`/blog/${slug}`, target]),
)

// VitePress wrote every blog post to `/blog/<slug>.html`. Astro's redirect
// config uses the build's directory format, which would emit those as
// `/blog/<slug>.html/index.html` — the wrong URL shape. Generate the legacy
// `.html` files directly at build time instead. The folded posts need the
// same treatment: their source file is gone from the blog directory, so its
// `.html` stub is generated here from `foldedBlogPosts`.
const blogDir = fileURLToPath(new URL('./src/content/blog', import.meta.url))
const legacyHtmlRedirects = {}
for (const file of readdirSync(blogDir)) {
  if (!/\.(md|mdx)$/.test(file)) continue
  const slug = file.replace(/\.(md|mdx)$/, '')
  legacyHtmlRedirects[`/blog/${slug}.html`] = `/blog/${slug}`
}
for (const [slug, target] of Object.entries(foldedBlogPosts)) {
  legacyHtmlRedirects[`/blog/${slug}.html`] = target
}

function legacyHtmlRedirectsIntegration() {
  return {
    name: 'legacy-html-redirects',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const distDir = fileURLToPath(dir)
        for (const [from, to] of Object.entries(legacyHtmlRedirects)) {
          const filePath = join(distDir, from.replace(/^\//, ''))
          mkdirSync(dirname(filePath), { recursive: true })
          const absolute = new URL(to, 'https://www.glossarist.org').href
          writeFileSync(
            filePath,
            `<!doctype html>
<title>Redirecting to ${to}</title>
<meta http-equiv="refresh" content="0;url=${to}">
<meta name="robots" content="noindex">
<link rel="canonical" href="${absolute}">
<body><a href="${to}">Redirecting to <code>${to}</code></a></body>
`,
          )
        }
      },
    },
  }
}

export default defineConfig({
  site: 'https://www.glossarist.org',
  integrations: [vue(), mdx(), sitemap(), pagefind(), legacyHtmlRedirectsIntegration()],
  redirects: { ...legacyRedirects, ...foldedBlogRedirects },
  // 'directory' format generates /path/index.html, which static hosts
  // (GitHub Pages) serve at BOTH /path and /path/. This matches the
  // markdown content's existing URL convention (directory links use
  // trailing slashes). 'ignore' lets us match either form at build time.
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  markdown: {
    processor: unified({
      rehypePlugins: [rehypeAdmonitions, rehypeTableScroll],
    }),
    // shikiConfig is deprecated but the unified() factory doesn't expose it yet
    // (only remarkPlugins/rehypePlugins/remarkRehype/gfm/smartypants). Without
    // this, every code block uses the single default 'github-dark' theme and
    // renders dark even in light mode.
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark',
      },
      wrap: true,
    },
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@': '/src',
        '@data': '/src/data',
        '@components': '/src/components',
        '@layouts': '/src/layouts',
      },
    },
  },
})
