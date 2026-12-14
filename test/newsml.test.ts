import { execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { validateOutput } from 'newsmlg2'
import { beforeAll, describe, expect, it } from 'vitest'
import { root } from './_helpers'

const BLOG_DIR = join(root, 'src/content/blog')
const OUT_DIR = join(root, 'dist/news-data')
const DATED_POST_RE = /^(\d{4}-\d{2}-\d{2}-.+)\.(mdx|md|adoc)$/

function listDatedSlugs(): string[] {
  return readdirSync(BLOG_DIR)
    .map((f) => f.match(DATED_POST_RE)?.[1])
    .filter((s): s is string => Boolean(s))
    .sort()
}

function snapshotTree(dir: string, prefix = ''): Map<string, Buffer> {
  const files = new Map<string, Buffer>()
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      for (const [k, v] of snapshotTree(full, rel)) files.set(k, v)
    } else {
      files.set(rel, readFileSync(full))
    }
  }
  return files
}

describe('NewsML-G2 spoke feed', () => {
  beforeAll(() => {
    execSync('npx astro build && node scripts/emit-newsml.mjs', {
      cwd: root,
      stdio: 'pipe',
    })
  }, 180_000)

  it('passes newsmlg2 validateOutput with zero errors', () => {
    expect(validateOutput(OUT_DIR)).toEqual([])
  })

  it('emits one article package and one <newsItem> per dated post', () => {
    const slugs = listDatedSlugs()
    expect(slugs.length).toBeGreaterThan(0)

    const xml = readFileSync(join(OUT_DIR, 'newsml.xml'), 'utf8')
    const newsItems = xml.match(/<newsItem\b/g) ?? []
    expect(newsItems).toHaveLength(slugs.length)

    const articleDirs = readdirSync(join(OUT_DIR, 'articles')).sort()
    expect(articleDirs).toEqual(slugs)

    for (const slug of slugs) {
      expect(existsSync(join(OUT_DIR, 'articles', slug, 'newsml.xml'))).toBe(true)
      expect(existsSync(join(OUT_DIR, 'articles', slug, 'body.md'))).toBe(true)
    }
  })

  it('emits canonicals matching https://www.glossarist.org/blog/<date>-<slug> and existing built pages', () => {
    const slugs = listDatedSlugs()
    const xml = readFileSync(join(OUT_DIR, 'newsml.xml'), 'utf8')
    const canonicals = Array.from(
      xml.matchAll(/<link rel="irel:canonical" href="([^"]+)"\/>/g),
      (m) => m[1],
    ).sort()

    expect(canonicals).toEqual(
      slugs.map((slug) => `https://www.glossarist.org/blog/${slug}`),
    )

    for (const slug of slugs) {
      expect(existsSync(join(root, 'dist/blog', slug, 'index.html'))).toBe(true)
    }
  })

  it('produces byte-identical output on re-emit', () => {
    const before = snapshotTree(OUT_DIR)
    execSync('node scripts/emit-newsml.mjs', { cwd: root, stdio: 'pipe' })
    const after = snapshotTree(OUT_DIR)

    expect(Array.from(after.keys())).toEqual(Array.from(before.keys()))
    for (const [rel, buf] of before) {
      expect(after.get(rel)?.equals(buf), `${rel} differed on re-emit`).toBe(true)
    }
  })
})
