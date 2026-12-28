import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { root, readBuilt, exists } from './_helpers'
import {
  REGISTERS_SCHEMA_URL,
  buildRegistersPayload,
  catalogLanguages,
  groupByPublisher,
  languageLabel,
  manifestUrlFor,
  registerSites,
  registers,
  resolveRegisters,
  type RegisterSnapshots,
} from '../src/data/registers'

// ── A small JSON Schema walker ──────────────────────────────────────────
// The repo has no JSON Schema dependency (ajv is only a transitive of
// eslint), so the test interprets the subset of draft 2020-12 that
// src/data/schemas/registers.schema.json uses: type, enum, required,
// properties, additionalProperties, items, minItems, minimum, minLength,
// pattern, $ref into $defs.

type JsonSchema = {
  type?: string | string[]
  enum?: unknown[]
  required?: string[]
  properties?: Record<string, JsonSchema>
  additionalProperties?: boolean | JsonSchema
  items?: JsonSchema
  minItems?: number
  minimum?: number
  minLength?: number
  pattern?: string
  $ref?: string
  $defs?: Record<string, JsonSchema>
}

const schemaPath = join(root, 'src/data/schemas/registers.schema.json')
const schema = JSON.parse(readFileSync(schemaPath, 'utf-8')) as JsonSchema
const snapshot = JSON.parse(
  readFileSync(join(root, 'src/data/register-manifests.json'), 'utf-8'),
) as RegisterSnapshots

function typeOf(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number'
  return typeof value
}

function resolveRef(ref: string): JsonSchema {
  if (!ref.startsWith('#/')) throw new Error(`unsupported $ref ${ref}`)
  let node: unknown = schema
  for (const part of ref.slice(2).split('/')) {
    node = (node as Record<string, unknown>)[part]
  }
  if (!node) throw new Error(`unresolved $ref ${ref}`)
  return node as JsonSchema
}

function validate(s: JsonSchema, value: unknown, path: string, errors: string[]): void {
  if (s.$ref) return validate(resolveRef(s.$ref), value, path, errors)
  if (s.type) {
    const allowed = Array.isArray(s.type) ? s.type : [s.type]
    const actual = typeOf(value)
    const ok = allowed.some((t) => t === actual || (t === 'number' && actual === 'integer'))
    if (!ok) {
      errors.push(`${path}: expected ${allowed.join('|')}, got ${actual}`)
      return
    }
  }
  if (s.enum && !s.enum.includes(value)) {
    errors.push(`${path}: ${JSON.stringify(value)} is not one of ${JSON.stringify(s.enum)}`)
  }
  if (typeof value === 'string') {
    if (s.minLength !== undefined && value.length < s.minLength) {
      errors.push(`${path}: shorter than ${s.minLength}`)
    }
    if (s.pattern && !new RegExp(s.pattern).test(value)) {
      errors.push(`${path}: ${JSON.stringify(value)} does not match ${s.pattern}`)
    }
  }
  if (typeof value === 'number' && s.minimum !== undefined && value < s.minimum) {
    errors.push(`${path}: ${value} < ${s.minimum}`)
  }
  if (Array.isArray(value)) {
    if (s.minItems !== undefined && value.length < s.minItems) {
      errors.push(`${path}: fewer than ${s.minItems} items`)
    }
    if (s.items) value.forEach((item, i) => validate(s.items!, item, `${path}[${i}]`, errors))
  } else if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    // `undefined` properties never reach the wire (JSON.stringify drops them).
    for (const key of s.required ?? []) {
      if (obj[key] === undefined) errors.push(`${path}: missing required "${key}"`)
    }
    for (const [key, prop] of Object.entries(obj)) {
      if (prop === undefined) continue
      const propSchema = s.properties?.[key]
      if (propSchema) validate(propSchema, prop, `${path}.${key}`, errors)
      else if (s.additionalProperties === false) {
        errors.push(`${path}: unexpected property "${key}"`)
      } else if (typeof s.additionalProperties === 'object') {
        validate(s.additionalProperties, prop, `${path}.${key}`, errors)
      }
    }
  }
}

function schemaErrors(value: unknown): string[] {
  const errors: string[] = []
  validate(schema, value, '$', errors)
  return errors
}

const resolved = resolveRegisters(snapshot)
const payload = buildRegistersPayload(resolved)

describe('registers.schema.json', () => {
  it('is a draft 2020-12 JSON Schema served at the catalog $schema URL', () => {
    expect((schema as { $schema?: string }).$schema).toBe(
      'https://json-schema.org/draft/2020-12/schema',
    )
    expect((schema as { $id?: string }).$id).toBe(REGISTERS_SCHEMA_URL)
  })

  it('has a dereferenceable $id matching the payload $schema', () => {
    expect(payload.$schema).toBe(REGISTERS_SCHEMA_URL)
  })
})

describe('register catalog (src/data/registers.ts)', () => {
  it('ids are unique', () => {
    const ids = registers.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('covers the six public sites with their URLs', () => {
    const byId = new Map(registerSites.map((s) => [s.id, s]))
    expect(byId.get('cie-eilv')?.url).toBe('https://www.glossarist.org/cie-eilv/')
    expect(byId.get('iala-vocab')?.url).toBe('https://www.glossarist.org/iala-vocab/')
    expect(byId.get('unidpp')?.url).toBe('https://www.glossarist.org/dpp/')
    expect(byId.get('isotc211')?.url).toBe('https://isotc211.geolexica.org/')
    expect(byId.get('osgeo')?.url).toBe('https://osgeo.geolexica.org/')
    expect(byId.get('vim')?.url).toBe('https://vocab.oimlsmart.org/')
  })

  it('the API site carries its machine surfaces', () => {
    const vim = registerSites.find((s) => s.id === 'vim')
    expect(vim?.apiBase).toBe('https://vocab.oimlsmart.org/v1')
    expect(vim?.llmsTxtUrl).toBe('https://vocab.oimlsmart.org/llms.txt')
    expect(vim?.mcpUrl).toBe('https://vocab.oimlsmart.org/mcp')
    expect(vim?.searchUrl).toBe('https://vocab.oimlsmart.org/vocab/search/')
  })

  it('every site carries its own search page, which honors ?q=', () => {
    for (const site of registerSites) {
      expect(site.searchUrl, `${site.id} searchUrl`).toMatch(/^https:\/\//)
      expect(site.searchUrl, `${site.id} searchUrl`).toContain('search')
    }
  })

  it('every register references a known site', () => {
    const siteIds = new Set(registerSites.map((s) => s.id))
    for (const register of registers) {
      expect(siteIds.has(register.siteId), `${register.id} siteId`).toBe(true)
    }
  })

  it('every site has at least one register', () => {
    for (const site of registerSites) {
      const count = registers.filter((r) => r.siteId === site.id).length
      expect(count, `${site.id} has no registers`).toBeGreaterThan(0)
    }
  })

  it('every register has https links, a publisher and valid language codes', () => {
    for (const register of registers) {
      expect(register.title.length, `${register.id} title`).toBeGreaterThan(0)
      expect(register.publisher.length, `${register.id} publisher`).toBeGreaterThan(0)
      expect(register.description.length, `${register.id} description`).toBeGreaterThan(0)
      expect(register.siteUrl, `${register.id} siteUrl`).toMatch(/^https:\/\//)
      expect(register.languages.length, `${register.id} languages`).toBeGreaterThan(0)
      for (const code of register.languages) {
        expect(code, `${register.id} language ${code}`).toMatch(/^[a-z]{3}$/)
      }
      expect(register.conceptCount, `${register.id} conceptCount`).toBeGreaterThanOrEqual(0)
      for (const file of register.bulkFormats) {
        expect(file.url, `${register.id} bulk url`).toMatch(/^https:\/\//)
      }
    }
  })

  it('static sites derive manifest URLs at <site>/data/<id>/manifest.json', () => {
    for (const register of resolved) {
      if (register.site.apiBase) {
        expect(register.manifestUrl, `${register.id} is API-served`).toBeUndefined()
        continue
      }
      expect(register.manifestUrl).toBe(
        `${register.site.url.replace(/\/$/, '')}/data/${register.id}/manifest.json`,
      )
    }
    expect(manifestUrlFor(registerSites[0], 'x')).toBe(
      'https://www.glossarist.org/cie-eilv/data/x/manifest.json',
    )
  })

  it('API-served registers expose the site machine surfaces', () => {
    for (const register of resolved.filter((r) => r.siteId === 'vim')) {
      expect(register.apiBase).toBe('https://vocab.oimlsmart.org/v1')
      expect(register.llmsTxtUrl).toBe('https://vocab.oimlsmart.org/llms.txt')
      expect(register.mcpUrl).toBe('https://vocab.oimlsmart.org/mcp')
    }
  })

  it('every language code has a display label', () => {
    for (const code of catalogLanguages(resolved)) {
      expect(languageLabel(code), code).toContain(code)
      expect(languageLabel(code), code).not.toBe(code)
    }
  })

  it('groups by publisher alphabetically with current editions first', () => {
    const groups = groupByPublisher(resolved)
    const names = groups.map((g) => g.publisher)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
    for (const group of groups) {
      const statuses = group.registers.map((r) => r.status)
      const firstHistorical = statuses.findIndex((s) => s === 'superseded' || s === 'historical')
      if (firstHistorical !== -1) {
        expect(statuses.slice(firstHistorical).every((s) => s !== 'current')).toBe(true)
      }
    }
    expect(groups.reduce((n, g) => n + g.registers.length, 0)).toBe(resolved.length)
  })
})

describe('register-manifests.json snapshot', () => {
  it('has an entry for every catalog register', () => {
    for (const register of registers) {
      expect(snapshot[register.id], `snapshot missing ${register.id}`).toBeTruthy()
    }
    expect(Object.keys(snapshot).sort()).toEqual(registers.map((r) => r.id).sort())
  })

  it('entries carry a live source and integer counts', () => {
    for (const [id, entry] of Object.entries(snapshot)) {
      expect(['manifest', 'api', 'fallback'], id).toContain(entry.source)
      expect(Number.isInteger(entry.conceptCount), id).toBe(true)
      expect(entry.conceptCount, id).toBeGreaterThan(0)
      expect(Array.isArray(entry.languages), id).toBe(true)
      for (const file of entry.bulkFormats) {
        expect(file.url, `${id} bulk url`).toMatch(/^https:\/\//)
      }
    }
  })

  it('resolveRegisters applies live counts and ignores fallback entries', () => {
    const applied = resolveRegisters({
      'cie-2020': {
        conceptCount: 9999,
        languages: ['eng', 'fra'],
        lastUpdated: '2026-01-02',
        bulkFormats: [],
        fetchedAt: '2026-01-02T00:00:00.000Z',
        source: 'manifest',
      },
      osgeo: {
        conceptCount: 1,
        languages: ['eng'],
        lastUpdated: null,
        bulkFormats: [],
        fetchedAt: null,
        source: 'fallback',
      },
    })
    const cie = applied.find((r) => r.id === 'cie-2020')
    expect(cie?.conceptCount).toBe(9999)
    expect(cie?.languages).toEqual(['eng', 'fra'])
    expect(cie?.countsSource).toBe('manifest')
    const osgeo = applied.find((r) => r.id === 'osgeo')
    expect(osgeo?.conceptCount).toBe(444)
    expect(osgeo?.countsSource).toBe('fallback')
  })
})

describe('GET /registers.json payload', () => {
  it('validates against registers.schema.json', () => {
    expect(schemaErrors(payload)).toEqual([])
  })

  it('reports the catalog totals', () => {
    expect(payload.registerCount).toBe(resolved.length)
    expect(payload.conceptCount).toBe(
      resolved.reduce((sum, register) => sum + register.conceptCount, 0),
    )
    expect(payload.hubUrl).toBe('https://www.glossarist.org/datasets/')
    expect(payload.sites).toHaveLength(registerSites.length)
  })

  it('rejects a payload that breaks the schema', () => {
    const broken = { ...payload, registers: [{ ...payload.registers[0], status: 'bogus' }] }
    expect(schemaErrors(broken).length).toBeGreaterThan(0)
    const missing: Record<string, unknown> = { ...payload }
    delete missing.registerCount
    expect(schemaErrors(missing).length).toBeGreaterThan(0)
  })
})

describe('/datasets (built output)', () => {
  it('renders dist/datasets/index.html', () => {
    expect(exists('dist/datasets/index.html')).toBe(true)
  })

  it('renders one card per catalog register, grouped by publisher', () => {
    const html = readBuilt('dist/datasets/index.html')
    for (const register of resolved) {
      expect(html, `missing card for ${register.id}`).toContain(`data-register="${register.id}"`)
    }
    for (const site of registerSites) {
      expect(html, `missing site link ${site.url}`).toContain(`href="${site.url}`)
    }
    expect(html).toContain('data-publisher="ISO/TC 211"')
    expect(html).toContain('class="publisher-title"')
  })

  it('ships the filter controls and the i18n keys', () => {
    const html = readBuilt('dist/datasets/index.html')
    expect(html).toContain('id="filter-language"')
    expect(html).toContain('id="filter-publisher"')
    expect(html).toContain('id="filter-include-superseded"')
    expect(html).toContain('data-i18n="datasets_filter_language"')
    expect(html).toContain('id="datasets-strings"')
  })

  it('ships the live search box, its plan and its i18n strings', () => {
    const html = readBuilt('dist/datasets/index.html')
    expect(html).toContain('id="register-search-form"')
    expect(html).toContain('id="register-search-input"')
    expect(html).toContain('id="register-search-results"')
    expect(html).toContain('data-search-i18n="datasets_search_title"')
    expect(html).toContain('id="register-search-strings"')
    expect(html).not.toContain('data-i18n="datasets_search_')
  })

  it('plans same-origin indexes, the OIML API and link-outs for the geolexica sites', () => {
    const html = readBuilt('dist/datasets/index.html')
    const match = html.match(/<script[^>]*id="register-search-plan"[^>]*>([\s\S]*?)<\/script>/)
    expect(match, 'register-search-plan JSON block missing').toBeTruthy()
    const plan = JSON.parse(match![1]) as {
      indexRegisterIds: string[]
      apiSiteIds: string[]
      linkRegisterIds: string[]
      registers: Array<{ id: string; indexUrl?: string }>
    }
    expect(plan.indexRegisterIds).toContain('cie-2020')
    expect(plan.indexRegisterIds).toContain('iala-2023')
    expect(plan.indexRegisterIds).toContain('dpp')
    expect(plan.indexRegisterIds).not.toContain('isotc211')
    expect(plan.apiSiteIds).toEqual(['vim'])
    expect(plan.linkRegisterIds).toEqual(['isotc211', 'osgeo'])
    expect(plan.registers.find((r) => r.id === 'cie-2020')?.indexUrl).toBe(
      'https://www.glossarist.org/cie-eilv/data/cie-2020/index.json',
    )
  })

  it('renders a link-out row per register whose index cannot be fetched cross-origin', () => {
    const html = readBuilt('dist/datasets/index.html')
    expect(html).toContain('data-search-link="isotc211"')
    expect(html).toContain('data-search-link="osgeo"')
    expect(html).toContain(
      'Search ISO/TC 211 Multi-Lingual Glossary of Terms on isotc211.geolexica.org →',
    )
    expect(html).toContain('href="https://osgeo.geolexica.org/search/"')
  })

  it('documents the federated search wiring', () => {
    const html = readBuilt('dist/datasets/index.html')
    expect(html).toContain('SEARCH_CORPORA')
    expect(html).toContain('/v1/search/all')
    expect(html).toContain('github.com/glossarist/glossarist-server')
    expect(html).toContain('href="/docs/software/glossarist-server/"')
  })

  it('is linked from the nav and footer', () => {
    const home = readBuilt('dist/index/index.html')
    expect(home).toContain('href="/datasets"')
    expect(home).toContain('Public registers')
  })

  it('publishes /registers.json, valid against the schema', () => {
    const file = join(root, 'dist/registers.json')
    expect(existsSync(file)).toBe(true)
    const served = JSON.parse(readFileSync(file, 'utf-8'))
    expect(schemaErrors(served)).toEqual([])
    expect(served.registerCount).toBe(served.registers.length)
    expect(served.registers.map((r: { id: string }) => r.id).sort()).toEqual(
      resolved.map((r) => r.id).sort(),
    )
  })

  it('serves the schema at /schemas/registers.schema.json', () => {
    const servedPath = join(root, 'dist/schemas/registers.schema.json')
    expect(existsSync(servedPath)).toBe(true)
    expect(JSON.parse(readFileSync(servedPath, 'utf-8'))).toEqual(schema)
  })

  it('lists /datasets in the sitemap', () => {
    const sitemap = readBuilt('dist/sitemap-0.xml')
    expect(sitemap).toContain('https://www.glossarist.org/datasets')
  })
})
