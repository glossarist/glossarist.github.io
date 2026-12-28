/**
 * Public register catalog — the source of truth of the discovery hub
 * (/datasets, /registers.json).
 *
 * A *site* is a deployment: a concept-browser static build (which publishes
 * `data/<registerId>/manifest.json` per register) or a glossarist-server
 * deployment (which lists its registers at `v1/registers`). A *register* is
 * one terminology register published by a site; edition series (IALA
 * revisions, VIM editions) are one entry per edition because each edition is
 * a register of its own with its own id, count and languages.
 *
 * `registers` below is hand-maintained and carries identity, links and the
 * offline fallback counts. The volatile fields — conceptCount, languages,
 * lastUpdated, bulkFormats — are refreshed at build time by
 * scripts/generate-register-manifests.mjs into src/data/register-manifests.json
 * (the committed snapshot doubles as the offline fallback), exactly as
 * generate-project-versions.mjs does for project versions.
 *
 * Always read the catalog through `resolveRegisters(snapshot)`; never import
 * `registers` directly for display. This module must stay importable by plain
 * Node (type-stripping only) — no JSON imports, no Astro/Vue dependencies.
 */

export type RegisterStatus = 'current' | 'superseded' | 'historical' | 'working'

/** Where the latest counts came from. `fallback` = the committed values. */
export type CountsSource = 'manifest' | 'api' | 'fallback'

export interface BulkFormat {
  /** Format id as the deployment names it: csv, jsonld, jsonl, turtle, tbx, gcr. */
  format: string
  url: string
  /** Size in bytes as reported by the manifest; omitted when unknown. */
  size?: number
}

export interface RegisterSite {
  id: string
  /** Deployment name — what a visitor lands on. */
  title: string
  url: string
  /** The site's own search page; it honors `?q=` (concept-browser SearchView). */
  searchUrl?: string
  /** glossarist-server Vocab API base (`…/v1`); absent for static-only sites. */
  apiBase?: string
  llmsTxtUrl?: string
  mcpUrl?: string
  /** Human documentation page for the API/MCP (what the MCP link opens). */
  docsUrl?: string
}

/** Hand-maintained catalog entry — the values here are the offline fallback. */
export interface RegisterEntry {
  /** Register id at its deployment (manifest `id` / `/v1/registers` id). */
  id: string
  title: string
  description: string
  /** Publishing body — the /datasets grouping key. */
  publisher: string
  siteId: string
  status: RegisterStatus
  /** Human edition label, when the register is one edition of a series. */
  edition?: string
  year?: number
  /** ISO 639-3 language codes. */
  languages: string[]
  conceptCount: number
  /** Last update date (YYYY-MM-DD) reported by the deployment. */
  lastUpdated?: string
  /** Human browsing URL of this register. */
  siteUrl: string
  bulkFormats: BulkFormat[]
  sourceRepo?: string
}

/** Volatile fields as last fetched by scripts/generate-register-manifests.mjs. */
export interface RegisterSnapshot {
  conceptCount: number
  languages: string[]
  lastUpdated: string | null
  bulkFormats: BulkFormat[]
  fetchedAt: string | null
  source: CountsSource
}

export type RegisterSnapshots = Record<string, RegisterSnapshot>

/** A catalog entry with its site's links and the latest counts applied. */
export interface Register extends RegisterEntry {
  site: RegisterSite
  /** The register's manifest.json on a static site; absent for API-only sites. */
  manifestUrl?: string
  apiBase?: string
  llmsTxtUrl?: string
  mcpUrl?: string
  docsUrl?: string
  countsSource: CountsSource
  fetchedAt: string | null
}

export interface PublisherGroup {
  publisher: string
  registers: Register[]
}

export const registerSites: RegisterSite[] = [
  {
    id: 'cie-eilv',
    title: 'CIE International Lighting Vocabulary',
    url: 'https://www.glossarist.org/cie-eilv/',
    searchUrl: 'https://www.glossarist.org/cie-eilv/search/',
  },
  {
    id: 'iala-vocab',
    title: 'IALA Dictionary',
    url: 'https://www.glossarist.org/iala-vocab/',
    searchUrl: 'https://www.glossarist.org/iala-vocab/search/',
  },
  {
    id: 'unidpp',
    title: 'UniDPP Terminology',
    url: 'https://www.glossarist.org/dpp/',
    searchUrl: 'https://www.glossarist.org/dpp/search/',
  },
  {
    id: 'isotc211',
    title: 'ISO/TC 211 Glossary',
    url: 'https://isotc211.geolexica.org/',
    searchUrl: 'https://isotc211.geolexica.org/search/',
  },
  {
    id: 'osgeo',
    title: 'OSGeo Glossary',
    url: 'https://osgeo.geolexica.org/',
    searchUrl: 'https://osgeo.geolexica.org/search/',
  },
  {
    id: 'vim',
    title: 'OIML Vocabularies',
    url: 'https://vocab.oimlsmart.org/',
    searchUrl: 'https://vocab.oimlsmart.org/vocab/search/',
    apiBase: 'https://vocab.oimlsmart.org/v1',
    llmsTxtUrl: 'https://vocab.oimlsmart.org/llms.txt',
    mcpUrl: 'https://vocab.oimlsmart.org/mcp',
    docsUrl: 'https://vocab.oimlsmart.org/docs',
  },
]

/** Export formats glossarist-server exposes at `/v1/registers/{id}/exports/{format}`. */
export const SERVER_EXPORT_FORMATS = ['jsonld', 'turtle', 'csv', 'gcr']

// ── IALA Dictionary — one entry per edition (1970–1989 → 2023 series) ──

const IALA_LANGUAGES = ['eng', 'fra', 'spa', 'deu']

/** The three bulk files an IALA manifest lists, without sizes (live fill adds them). */
function ialaBulk(id: string): BulkFormat[] {
  const base = `https://www.glossarist.org/iala-vocab/data/${id}/${id}`
  return [
    { format: 'csv', url: `${base}.csv` },
    { format: 'jsonld', url: `${base}.jsonld` },
    { format: 'turtle', url: `${base}.ttl` },
  ]
}

function ialaRegister(
  id: string,
  year: number,
  conceptCount: number,
  status: RegisterStatus,
  description: string,
): RegisterEntry {
  const edition =
    id === 'iala-1970-89' ? '1970–1989 edition' : `${year} ${year < 2012 ? 'edition' : 'revision'}`
  const title =
    id === 'iala-1970-89'
      ? 'IALA Dictionary 1970–1989 Edition'
      : `IALA Dictionary ${year} ${year < 2012 ? 'Edition' : 'Revision'}`
  return {
    id,
    title,
    description,
    publisher: 'IALA',
    siteId: 'iala-vocab',
    status,
    edition: edition.charAt(0).toUpperCase() + edition.slice(1),
    year,
    languages: IALA_LANGUAGES,
    conceptCount,
    lastUpdated: '2026-12-04',
    siteUrl: `https://www.glossarist.org/iala-vocab/dataset/${id}/`,
    bulkFormats: ialaBulk(id),
    sourceRepo: 'https://github.com/glossarist/iala-vocab',
  }
}

/** Static-site registers (CIE, IALA, UniDPP, ISO/TC 211, OSGeo). */
const staticRegisters: RegisterEntry[] = [
  // ── CIE International Lighting Vocabulary ─────────────────────────
  {
    id: 'cie-2020',
    title: 'CIE S 017:2020 ILV',
    description:
      'The International Lighting Vocabulary (ILV), 2nd edition (CIE S 017:2020). Free electronic edition provided by the CIE.',
    publisher: 'CIE',
    siteId: 'cie-eilv',
    status: 'current',
    edition: '2nd edition (CIE S 017:2020)',
    year: 2020,
    languages: ['eng'],
    conceptCount: 1347,
    lastUpdated: '2026-12-18',
    siteUrl: 'https://www.glossarist.org/cie-eilv/dataset/cie-2020/',
    bulkFormats: [
      {
        format: 'csv',
        url: 'https://www.glossarist.org/cie-eilv/data/cie-2020/cie-2020.csv',
        size: 883819,
      },
      {
        format: 'jsonld',
        url: 'https://www.glossarist.org/cie-eilv/data/cie-2020/cie-2020.jsonld',
        size: 8343356,
      },
      {
        format: 'turtle',
        url: 'https://www.glossarist.org/cie-eilv/data/cie-2020/cie-2020.ttl',
        size: 4855,
      },
    ],
    sourceRepo: 'https://github.com/glossarist/cie-eilv',
  },
  {
    id: 'cie-2011',
    title: 'CIE S 017:2011 ILV',
    description:
      'The International Lighting Vocabulary (ILV), 1st edition (CIE S 017:2011). Archived snapshot of the defunct eilv.cie.co.at site, scraped from web.archive.org.',
    publisher: 'CIE',
    siteId: 'cie-eilv',
    status: 'historical',
    edition: '1st edition (CIE S 017:2011)',
    year: 2011,
    languages: ['eng'],
    conceptCount: 1448,
    lastUpdated: '2026-12-05',
    siteUrl: 'https://www.glossarist.org/cie-eilv/dataset/cie-2011/',
    bulkFormats: [
      {
        format: 'csv',
        url: 'https://www.glossarist.org/cie-eilv/data/cie-2011/cie-2011.csv',
        size: 571550,
      },
      {
        format: 'jsonld',
        url: 'https://www.glossarist.org/cie-eilv/data/cie-2011/cie-2011.jsonld',
        size: 4988296,
      },
      {
        format: 'turtle',
        url: 'https://www.glossarist.org/cie-eilv/data/cie-2011/cie-2011.ttl',
        size: 4841,
      },
    ],
    sourceRepo: 'https://github.com/glossarist/cie-eilv',
  },

  // ── IALA Dictionary — nine editions, 1970–1989 to 2023 ────────────
  ialaRegister(
    'iala-1970-89',
    1989,
    2586,
    'superseded',
    'Foundational IALA Dictionary edition compiled between 1970 and 1989; superseded by the 2009 Edition.',
  ),
  ialaRegister(
    'iala-2009',
    2009,
    2665,
    'superseded',
    'Cumulative state of the IALA Dictionary as of the 2009 Edition; superseded by the 2012 Revision.',
  ),
  ialaRegister(
    'iala-2012',
    2012,
    2707,
    'superseded',
    'Cumulative state of the IALA Dictionary as of the 2012 Revision; superseded by the 2015 Revision.',
  ),
  ialaRegister(
    'iala-2015',
    2015,
    2708,
    'superseded',
    'Cumulative state of the IALA Dictionary as of the 2015 Revision; superseded by the 2016 Revision.',
  ),
  ialaRegister(
    'iala-2016',
    2016,
    2720,
    'superseded',
    'Cumulative state of the IALA Dictionary as of the 2016 Revision; superseded by the 2017 Revision.',
  ),
  ialaRegister(
    'iala-2017',
    2017,
    2722,
    'superseded',
    'Cumulative state of the IALA Dictionary as of the 2017 Revision; superseded by the 2018 Revision.',
  ),
  ialaRegister(
    'iala-2018',
    2018,
    2748,
    'superseded',
    'Cumulative state of the IALA Dictionary as of the 2018 Revision; superseded by the 2022 Revision.',
  ),
  ialaRegister(
    'iala-2022',
    2022,
    2750,
    'superseded',
    'Cumulative state of the IALA Dictionary as of the 2022 Revision; superseded by the 2023 Revision.',
  ),
  ialaRegister(
    'iala-2023',
    2023,
    2807,
    'current',
    'Current edition of the IALA Dictionary, reflecting contemporary practice in electronic navigation, VTS, AIS and e-Navigation.',
  ),

  // ── UniDPP ────────────────────────────────────────────────────────
  {
    id: 'dpp',
    title: 'Digital Product Passport — Terminology',
    description:
      'Digital Product Passport terminology harvested from the EN 18216–18246:2026 terms-and-definitions clauses, CWA 18291:2025 and IDTA 01001-3.2, plus framework terms proposed by UniDPP. Working dataset and single source of truth for the proposed ISO 25534-1 Part 1 (Vocabulary) draft.',
    publisher: 'UniDPP',
    siteId: 'unidpp',
    status: 'working',
    edition: 'Working dataset',
    year: 2026,
    languages: ['eng'],
    conceptCount: 142,
    lastUpdated: '2026-12-26',
    siteUrl: 'https://www.glossarist.org/dpp/dataset/dpp/',
    bulkFormats: [],
    sourceRepo: 'https://github.com/glossarist/dpp',
  },

  // ── ISO/TC 211 ────────────────────────────────────────────────────
  {
    id: 'isotc211',
    title: 'ISO/TC 211 Multi-Lingual Glossary of Terms',
    description:
      'Geographic information terminology — a compound register of the records published in ISO/TC 211-sponsored International Standards and Technical Specifications.',
    publisher: 'ISO/TC 211',
    siteId: 'isotc211',
    status: 'current',
    languages: ['eng'],
    conceptCount: 1507,
    lastUpdated: '2026-12-18',
    siteUrl: 'https://isotc211.geolexica.org/',
    bulkFormats: [
      {
        format: 'csv',
        url: 'https://isotc211.geolexica.org/data/isotc211/isotc211.csv',
        size: 3338107,
      },
      {
        format: 'jsonld',
        url: 'https://isotc211.geolexica.org/data/isotc211/isotc211.jsonld',
        size: 25437156,
      },
      {
        format: 'jsonl',
        url: 'https://isotc211.geolexica.org/data/isotc211/isotc211.jsonl',
        size: 3551290,
      },
      {
        format: 'tbx',
        url: 'https://isotc211.geolexica.org/data/isotc211/isotc211.tbx.xml',
        size: 2563441,
      },
      {
        format: 'turtle',
        url: 'https://isotc211.geolexica.org/data/isotc211/isotc211.ttl',
        size: 2592767,
      },
    ],
    sourceRepo: 'https://github.com/geolexica/isotc211-glossary',
  },

  // ── OSGeo ─────────────────────────────────────────────────────────
  {
    id: 'osgeo',
    title: 'OSGeo Lexicon',
    description: 'Open Source Geospatial Foundation glossary of geospatial terms.',
    publisher: 'OSGeo',
    siteId: 'osgeo',
    status: 'current',
    languages: ['eng'],
    conceptCount: 444,
    lastUpdated: '2026-12-16',
    siteUrl: 'https://osgeo.geolexica.org/',
    bulkFormats: [
      { format: 'csv', url: 'https://osgeo.geolexica.org/data/osgeo/osgeo.csv', size: 95859 },
      {
        format: 'jsonld',
        url: 'https://osgeo.geolexica.org/data/osgeo/osgeo.jsonld',
        size: 1004824,
      },
      { format: 'jsonl', url: 'https://osgeo.geolexica.org/data/osgeo/osgeo.jsonl', size: 417719 },
      { format: 'tbx', url: 'https://osgeo.geolexica.org/data/osgeo/osgeo.tbx.xml', size: 115370 },
      { format: 'turtle', url: 'https://osgeo.geolexica.org/data/osgeo/osgeo.ttl', size: 102515 },
    ],
    sourceRepo: 'https://github.com/geolexica/osgeo-glossary',
  },
]

// ── OIML reference deployment — glossarist-server at vocab.oimlsmart.org ──
//
// API-served registers: no per-register manifest. Counts come from
// `/v1/registers`; bulk exports from `/v1/registers/{id}/exports/{format}`.

function serverExports(id: string): BulkFormat[] {
  return SERVER_EXPORT_FORMATS.map((format) => ({
    format,
    url: `https://vocab.oimlsmart.org/v1/registers/${id}/exports/${format}`,
  }))
}

function serverRegister(
  entry: Omit<RegisterEntry, 'siteId' | 'siteUrl' | 'bulkFormats'>,
): RegisterEntry {
  return {
    ...entry,
    siteId: 'vim',
    siteUrl: `https://vocab.oimlsmart.org/vocab/dataset/${entry.id}/`,
    bulkFormats: serverExports(entry.id),
  }
}

/** The deployment's register titles for the VIM (OIML V 2) and VIML (OIML V 1) series. */
const VIM_TITLES: Record<string, string> = {
  'vim-1984': 'OIML V 2:1984',
  'vim-1984-cor-1987': 'OIML V 2:1984/Cor.1:1987',
  'vim-1993': 'OIML V 2:1993',
  'vim-2007': 'OIML V 2-200:2007',
  'vim-2010': 'OIML V 2-200:2010',
  'vim-2012': 'OIML V 2-200:2012',
  'viml-1968': 'OIML V 1:1968',
  'viml-2000': 'OIML V 1:2000',
  'viml-2013': 'OIML V 1:2013',
  'viml-2022': 'OIML V 1:2022',
}

function vimRegisters(): RegisterEntry[] {
  const vim: [string, number, number][] = [
    ['vim-1984', 1984, 138],
    ['vim-1984-cor-1987', 1987, 138],
    ['vim-1993', 1993, 120],
    ['vim-2007', 2007, 144],
    ['vim-2010', 2010, 144],
    ['vim-2012', 2012, 146],
  ]
  const viml: [string, number, number][] = [
    ['viml-1968', 1968, 276],
    ['viml-2000', 2000, 44],
    ['viml-2013', 2013, 135],
    ['viml-2022', 2022, 135],
  ]
  const build = (
    series: 'vim' | 'viml',
    [id, year, conceptCount]: [string, number, number],
    latestYear: number,
  ): RegisterEntry =>
    serverRegister({
      id,
      title: VIM_TITLES[id] ?? id,
      description:
        series === 'vim'
          ? `International Vocabulary of Metrology (VIM), as published by OIML as V 2 (${year} edition).`
          : `International Vocabulary of terms in Legal Metrology (VIML), as published by OIML as V 1 (${year} edition).`,
      publisher: 'OIML',
      status: year === latestYear ? 'current' : 'superseded',
      edition: String(year),
      year,
      // viml-1968 is French-only on the deployment; every other edition is en/fr.
      languages: id === 'viml-1968' ? ['fra'] : ['eng', 'fra'],
      conceptCount,
    })
  return [...vim.map((e) => build('vim', e, 2012)), ...viml.map((e) => build('viml', e, 2022))]
}

const serverRegisters: RegisterEntry[] = [
  serverRegister({
    id: 'oiml-complete',
    title: 'OIML Complete Vocabulary',
    description:
      'The complete OIML vocabulary served by the reference glossarist-server deployment — designations across the OIML registers, in German, English, French, Polish and Spanish.',
    publisher: 'OIML',
    status: 'current',
    edition: '2026',
    year: 2026,
    languages: ['deu', 'eng', 'fra', 'pol', 'spa'],
    conceptCount: 6031,
  }),
  serverRegister({
    id: 'si-units',
    title: 'SI Units',
    description:
      'The SI units: ingested from UnitsDB with QUDT typing and typed as the `unit` item class on the reference deployment.',
    publisher: 'UnitsDB',
    status: 'current',
    languages: ['eng', 'fra'],
    conceptCount: 126,
  }),
  serverRegister({
    id: 'si-quantities',
    title: 'ISQ Quantities',
    description:
      'Quantities of the International System of Quantities (ISQ): ingested from UnitsDB with QUDT typing and typed as the `quantity` item class on the reference deployment.',
    publisher: 'UnitsDB',
    status: 'current',
    languages: ['eng', 'fra'],
    conceptCount: 200,
  }),
  serverRegister({
    id: 'si-reference',
    title: 'SI Reference — units and defining constants',
    description:
      'BIPM SI Digital Framework mirrored read-only as a demo crosswalk of SI units and defining constants. BIPM data © BIPM, all rights reserved.',
    publisher: 'BIPM',
    status: 'current',
    languages: ['eng', 'fra'],
    conceptCount: 52,
  }),
  ...vimRegisters(),
]

/** The full catalog: static-site registers first, then the API deployment. */
export const registers: RegisterEntry[] = [...staticRegisters, ...serverRegisters]

/** English names of the language codes the catalog uses (ISO 639-3). */
export const LANGUAGE_LABELS: Record<string, string> = {
  eng: 'English',
  fra: 'French',
  spa: 'Spanish',
  deu: 'German',
  pol: 'Polish',
}

/** `English (eng)` — the code stays visible because it is what the APIs take. */
export function languageLabel(code: string): string {
  const name = LANGUAGE_LABELS[code]
  return name ? `${name} (${code})` : code
}

/** Display label for a bulk format id: `turtle` → `Turtle`, `jsonld` → `JSON-LD`. */
export function formatLabel(format: string): string {
  const labels: Record<string, string> = {
    csv: 'CSV',
    jsonld: 'JSON-LD',
    jsonl: 'JSONL',
    turtle: 'Turtle',
    tbx: 'TBX',
    gcr: 'GCR',
    yaml: 'YAML',
  }
  return labels[format] ?? format.toUpperCase()
}

/** `8343356` → `8.0 MB`; sizes come from manifests and may be stale. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`
}

function trimSlash(url: string): string {
  return url.endsWith('/') ? url.slice(0, -1) : url
}

/** Where a static site publishes a register's manifest.json. */
export function manifestUrlFor(site: RegisterSite, id: string): string {
  return `${trimSlash(site.url)}/data/${id}/manifest.json`
}

function siteById(id: string): RegisterSite {
  const site = registerSites.find((s) => s.id === id)
  if (!site) throw new Error(`registers.ts: unknown site "${id}"`)
  return site
}

/**
 * Apply the latest snapshot to the catalog. A snapshot entry is used only
 * when it carries real data (`source` manifest/api); `fallback` entries keep
 * the hand-maintained values.
 */
export function resolveRegisters(snapshot?: RegisterSnapshots | null): Register[] {
  return registers.map((entry) => {
    const site = siteById(entry.siteId)
    const latest = snapshot?.[entry.id]
    const live = latest && latest.source !== 'fallback' ? latest : undefined
    return {
      ...entry,
      ...(live
        ? {
            conceptCount: live.conceptCount,
            languages: live.languages,
            lastUpdated: live.lastUpdated ?? entry.lastUpdated,
            bulkFormats: live.bulkFormats,
          }
        : {}),
      site,
      manifestUrl: site.apiBase ? undefined : manifestUrlFor(site, entry.id),
      apiBase: site.apiBase,
      llmsTxtUrl: site.llmsTxtUrl,
      mcpUrl: site.mcpUrl,
      docsUrl: site.docsUrl,
      countsSource: live?.source ?? 'fallback',
      fetchedAt: live?.fetchedAt ?? null,
    }
  })
}

const STATUS_ORDER: Record<RegisterStatus, number> = {
  current: 0,
  working: 0,
  superseded: 1,
  historical: 2,
}

/** Current editions first, then newest year, then id — deterministic for the page and JSON. */
export function compareRegisters(a: RegisterEntry, b: RegisterEntry): number {
  return (
    STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
    (b.year ?? 0) - (a.year ?? 0) ||
    a.id.localeCompare(b.id)
  )
}

/** Group by publishing body, alphabetically; registers sorted by `compareRegisters`. */
export function groupByPublisher(list: Register[]): PublisherGroup[] {
  const groups = new Map<string, Register[]>()
  for (const register of list) {
    const group = groups.get(register.publisher) ?? []
    group.push(register)
    groups.set(register.publisher, group)
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([publisher, grouped]) => ({ publisher, registers: [...grouped].sort(compareRegisters) }))
}

/** Every ISO 639-3 code in the catalog, sorted. */
export function catalogLanguages(list: Register[]): string[] {
  return [...new Set(list.flatMap((register) => register.languages))].sort()
}

/** The catalog as served by GET /registers.json (see src/data/schemas/registers.schema.json). */
export interface RegistersPayload {
  $schema: string
  name: string
  description: string
  hubUrl: string
  registerCount: number
  conceptCount: number
  sites: RegisterSite[]
  registers: Register[]
}

export const REGISTERS_SCHEMA_URL = 'https://www.glossarist.org/schemas/registers.schema.json'

export function buildRegistersPayload(list: Register[], siteUrl?: URL): RegistersPayload {
  return {
    $schema: REGISTERS_SCHEMA_URL,
    name: 'Glossarist public registers',
    description:
      'Every terminology register published on Glossarist — static concept-browser sites and glossarist-server deployments — with concept counts, languages, bulk downloads and machine surfaces.',
    hubUrl: new URL('/datasets/', siteUrl ?? 'https://www.glossarist.org').href,
    registerCount: list.length,
    conceptCount: list.reduce((sum, register) => sum + register.conceptCount, 0),
    sites: registerSites,
    registers: list,
  }
}
