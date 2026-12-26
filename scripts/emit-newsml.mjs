// Emits the spoke repository via the newsmlg2 library API.
// Source posts are MDX, while newsmlg2's loadMarkdownPosts only reads
// YYYY-MM-DD-*.md / .adoc, so we materialize stripped .md copies in a
// temporary directory without modifying the source files.
import {
  copyFileSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { marked } from 'marked'
import { emitNewsml, loadMarkdownPosts, validateOutput } from 'newsmlg2'
import { parse as yamlParse } from 'yaml'

const DATED_POST_RE = /^(\d{4}-\d{2}-\d{2}-.+)\.(mdx|md|adoc)$/

function stripMdxToMarkdown(source, filename) {
  const fmMatch = source.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/)
  const frontmatter = fmMatch ? fmMatch[0] : ''
  const body = fmMatch ? source.slice(frontmatter.length) : source

  const lines = body.split(/\r?\n/)
  const out = []
  let inFence = false
  let fenceChar = ''

  for (const line of lines) {
    const trimmed = line.trim()
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/)
    if (fenceMatch) {
      if (!inFence) {
        inFence = true
        fenceChar = fenceMatch[1][0]
      } else if (trimmed.startsWith(fenceChar.repeat(3))) {
        inFence = false
        fenceChar = ''
      }
      out.push(line)
      continue
    }

    if (inFence) {
      out.push(line)
      continue
    }

    // Strip MDX JSX comments: {/* ... */}
    if (/^\s*\{\/\*[\s\S]*\*\/\}\s*$/.test(line)) continue

    // Strip top-level ESM import/export lines
    if (/^\s*(?:import|export)\s+/.test(line)) continue

    // Strip standalone JSX component lines (not wrapped in backticks)
    if (/^\s*<[A-Z][A-Za-z0-9.]*(?:\s[^>]*)?\s*\/?>\s*$/.test(line)) continue
    if (/^\s*<\/[A-Z][A-Za-z0-9.]*>\s*$/.test(line)) continue

    // Fail loudly if remaining unescaped JSX expressions or component tags exist
    // outside inline code spans
    const withoutInlineCode = line.replace(/`[^`]*`/g, '')
    if (/\{\/\*|\*\/\}|<[A-Z][A-Za-z0-9.]*[\s/>]/.test(withoutInlineCode)) {
      throw new Error(`Cannot safely strip MDX syntax in ${filename}: ${line}`)
    }

    out.push(line)
  }

  return `${frontmatter}${out.join('\n')}`
}

const cfg = yamlParse(readFileSync('spoke.yaml', 'utf8'))
const tmpDir = mkdtempSync(join(tmpdir(), 'glossarist-newsml-'))

try {
  for (const entry of readdirSync(cfg.contentDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue
    const match = entry.name.match(DATED_POST_RE)
    if (!match) continue
    const [, stem, ext] = match
    const srcPath = join(cfg.contentDir, entry.name)
    if (ext === 'mdx') {
      const stripped = stripMdxToMarkdown(readFileSync(srcPath, 'utf8'), entry.name)
      writeFileSync(join(tmpDir, `${stem}.md`), stripped, 'utf8')
    } else {
      copyFileSync(srcPath, join(tmpDir, entry.name))
    }
  }

  const posts = loadMarkdownPosts({ contentDir: tmpDir }).map((post) => ({
    ...post,
    canonical: `${cfg.base.replace(/\/$/, '')}/${cfg.postsPath ?? 'blog'}/${post.date}-${post.slug}/`,
  }))
  const n = emitNewsml({
    spoke: { id: cfg.id, name: cfg.name, base: cfg.base },
    posts,
    outDir: cfg.outDir,
    renderBody: (md) => marked.parse(md, { async: false }),
  })

  const errors = validateOutput(cfg.outDir)
  if (errors.length) {
    for (const e of errors) console.error(`newsml: ${e}`)
    process.exit(1)
  }
  console.log(`newsml: ${n} item(s) -> ${cfg.outDir}`)
} finally {
  rmSync(tmpDir, { recursive: true, force: true })
}
