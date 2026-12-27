import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { root } from './_helpers'

const BLOG_DIR = join(root, 'src/content/blog')
const ARCHIVE_DIR = join(root, 'src/content/blog-archive')
const DIST_BLOG_DIR = join(root, 'dist/blog')
const DATED_POST_RE = /^(\d{4}-\d{2}-\d{2}-.+)\.(mdx|md|adoc)$/
const REFRESH_RE = /<meta http-equiv="refresh" content="0;url=([^"]+)">/

function datedSlugs(dir: string): string[] {
  return readdirSync(dir)
    .map((f) => f.match(DATED_POST_RE)?.[1])
    .filter((s): s is string => Boolean(s))
    .sort()
}

function redirectTarget(stub: string, label: string): string {
  const match = stub.match(REFRESH_RE)
  expect(match, `${label} has no meta refresh redirect`).not.toBeNull()
  return match![1]
}

describe('folded news posts (news editorial policy)', () => {
  // A per-version post folded into a digest moves to src/content/blog-archive/,
  // outside the blog glob — so it stops building, listing and feeding. Its
  // published URLs are forever: the clean URL (an Astro redirect page) and the
  // VitePress-era `.html` URL must both keep the fragment pointing at the
  // post's record in the digest, and the listing, sitemap, RSS and NewsML feed
  // must no longer name it.
  it('redirects every archived post to an anchor its digest carries, and delists it', () => {
    const archived = datedSlugs(ARCHIVE_DIR)
    expect(archived.length, 'expected archived posts in src/content/blog-archive').toBeGreaterThan(
      0,
    )

    const live = new Set(datedSlugs(BLOG_DIR))
    const blogHtml = readFileSync(join(DIST_BLOG_DIR, 'index.html'), 'utf-8')
    const sitemapXml = readFileSync(join(root, 'dist/sitemap-0.xml'), 'utf-8')
    const rssXml = readFileSync(join(root, 'dist/rss.xml'), 'utf-8')
    const newsmlXml = readFileSync(join(root, 'dist/news-data/newsml.xml'), 'utf-8')

    for (const slug of archived) {
      expect(live.has(slug), `${slug} is both live and archived`).toBe(false)

      const stubFile = join(DIST_BLOG_DIR, slug, 'index.html')
      expect(existsSync(stubFile), `missing built redirect stub dist/blog/${slug}/index.html`).toBe(
        true,
      )
      const stub = readFileSync(stubFile, 'utf-8')
      const target = redirectTarget(stub, `dist/blog/${slug}/index.html`)
      expect(stub, `dist/blog/${slug}/index.html has no link carrying the anchor`).toContain(
        `href="${target}"`,
      )

      const [path, anchor] = target.split('#')
      expect(anchor, `${slug} redirects without an anchor (${target})`).toBeTruthy()

      const digestSlug = path.replace(/^\/blog\//, '').replace(/\/$/, '')
      const digestFile = join(BLOG_DIR, `${digestSlug}.mdx`)
      expect(
        existsSync(digestFile),
        `${slug} redirects to a post that does not exist (${path})`,
      ).toBe(true)
      expect(
        readFileSync(digestFile, 'utf-8'),
        `${digestFile} is missing id="${anchor}"`,
      ).toContain(`id="${anchor}"`)

      const digestHtmlFile = join(DIST_BLOG_DIR, digestSlug, 'index.html')
      expect(existsSync(digestHtmlFile), `missing built digest page for ${digestSlug}`).toBe(true)
      expect(
        readFileSync(digestHtmlFile, 'utf-8'),
        `built digest page is missing id="${anchor}"`,
      ).toContain(`id="${anchor}"`)

      const legacyStubFile = join(DIST_BLOG_DIR, `${slug}.html`)
      expect(existsSync(legacyStubFile), `missing legacy redirect dist/blog/${slug}.html`).toBe(
        true,
      )
      const legacyStub = readFileSync(legacyStubFile, 'utf-8')
      expect(redirectTarget(legacyStub, `dist/blog/${slug}.html`)).toBe(target)
      expect(legacyStub, `dist/blog/${slug}.html has no link carrying the anchor`).toContain(
        `href="${target}"`,
      )

      expect(blogHtml).not.toContain(`href="/blog/${slug}"`)
      expect(sitemapXml).not.toContain(`/blog/${slug}<`)
      expect(rssXml).not.toContain(`/blog/${slug}`)
      expect(newsmlXml).not.toContain(`/blog/${slug}`)
      expect(existsSync(join(root, 'dist/news-data/articles', slug))).toBe(false)
    }
  })
})
