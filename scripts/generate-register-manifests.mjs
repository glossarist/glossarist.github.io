#!/usr/bin/env node
/**
 * Refresh src/data/register-manifests.json from the deployments' own
 * catalogs: each concept-browser site publishes
 * `data/<registerId>/manifest.json`, each glossarist-server deployment
 * lists its registers at `v1/registers`.
 *
 * Never hand-edit the snapshot — src/data/registers.ts carries the offline
 * fallbacks and this script overwrites the volatile fields (concept counts,
 * languages, last-updated dates, bulk download sizes) at build time. On any
 * network failure the committed snapshot entry is kept as-is; with no
 * snapshot entry the static catalog values are written as `fallback`.
 *
 * Reads:  src/data/registers.ts (sites, register ids, fallback values)
 *         src/data/register-manifests.json (committed snapshot)
 * Writes: src/data/register-manifests.json
 *   { [id]: { conceptCount, languages, lastUpdated, bulkFormats, fetchedAt, source } }
 *   source: 'manifest' | 'api' | 'fallback'
 */
import { readFileSync, writeFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const OUTPUT = resolve(ROOT, 'src', 'data', 'register-manifests.json')

const { registerSites, registers, manifestUrlFor, SERVER_EXPORT_FORMATS } = await import(
  pathToFileURL(resolve(ROOT, 'src', 'data', 'registers.ts')).href
)

const headers = { 'User-Agent': 'glossarist.org-build', Accept: 'application/json' }

let committed = {}
try {
  committed = JSON.parse(readFileSync(OUTPUT, 'utf-8'))
} catch {
  committed = {}
}

async function fetchJson(url) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

/** The committed snapshot entry when it has real data, else the static fallback. */
function fallbackFor(entry) {
  const previous = committed[entry.id]
  if (previous && previous.source !== 'fallback') return previous
  return {
    conceptCount: entry.conceptCount,
    languages: entry.languages,
    lastUpdated: entry.lastUpdated ?? null,
    bulkFormats: entry.bulkFormats,
    fetchedAt: null,
    source: 'fallback',
  }
}

function fromManifest(site, manifest) {
  if (typeof manifest.conceptCount !== 'number') throw new Error('no conceptCount')
  const base = `${site.url.replace(/\/$/, '')}${manifest.baseUrl ?? `/data/${manifest.id}`}`
  return {
    conceptCount: manifest.conceptCount,
    languages: manifest.languages ?? [],
    lastUpdated: manifest.lastUpdated ?? null,
    bulkFormats: (manifest.bulkFormats ?? []).map((f) => ({
      format: f.format,
      url: `${base}/${f.file}`,
      ...(typeof f.size === 'number' ? { size: f.size } : {}),
    })),
    fetchedAt: new Date().toISOString(),
    source: 'manifest',
  }
}

/**
 * The export formats a register actually serves. Not every register
 * carries every format: units/quantities registers (si-units, …) answer
 * 200 only for jsonld + csv and 404 for turtle/gcr — so probe each URL
 * rather than linking formats the API does not have.
 */
async function serverExports(site, registerId) {
  const probe = (format) =>
    fetch(`${site.apiBase}/registers/${registerId}/exports/${format}`, {
      method: 'HEAD',
      headers: { ...headers, Accept: '*/*' },
      signal: AbortSignal.timeout(10000),
    })
      .then((res) => res.ok)
      .catch(() => false)

  const available = await Promise.all(SERVER_EXPORT_FORMATS.map(probe))
  return SERVER_EXPORT_FORMATS.filter((_, i) => available[i]).map((format) => ({
    format,
    url: `${site.apiBase}/registers/${registerId}/exports/${format}`,
  }))
}

async function fromApi(site, record) {
  if (typeof record.concept_count !== 'number') throw new Error('no concept_count')
  let languages = record.languages ?? []
  if (typeof languages === 'string') languages = JSON.parse(languages)
  return {
    conceptCount: record.concept_count,
    languages,
    lastUpdated: null,
    bulkFormats: await serverExports(site, record.id),
    fetchedAt: new Date().toISOString(),
    source: 'api',
  }
}

const out = {}
let live = 0

for (const site of registerSites) {
  const entries = registers.filter((entry) => entry.siteId === site.id)

  if (site.apiBase) {
    // One call covers every register of a glossarist-server deployment.
    let byId = null
    try {
      const body = await fetchJson(`${site.apiBase}/registers`)
      byId = new Map((body.registers ?? []).map((record) => [record.id, record]))
    } catch (e) {
      console.warn(`  ${site.id}: API fetch failed (${e.message}); keeping snapshot/fallback`)
    }
    for (const entry of entries) {
      const record = byId?.get(entry.id)
      if (record) {
        try {
          out[entry.id] = await fromApi(site, record)
          live += 1
          continue
        } catch (e) {
          console.warn(`  ${entry.id}: bad API record (${e.message}); keeping snapshot/fallback`)
        }
      }
      out[entry.id] = fallbackFor(entry)
    }
    continue
  }

  for (const entry of entries) {
    const url = manifestUrlFor(site, entry.id)
    try {
      out[entry.id] = fromManifest(site, await fetchJson(url))
      live += 1
    } catch (e) {
      console.warn(`  ${entry.id}: manifest fetch failed (${e.message}); keeping snapshot/fallback`)
      out[entry.id] = fallbackFor(entry)
    }
  }
}

writeFileSync(OUTPUT, JSON.stringify(out, null, 2) + '\n')
console.log(`Wrote ${OUTPUT} (${live}/${registers.length} from live deployments)`)
