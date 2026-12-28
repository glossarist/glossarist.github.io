/**
 * Cross-register search for the /datasets discovery hub
 * (glossarist/glossarist.github.io#173).
 *
 * Pure logic only: normalization, matching, ranking, capping and the wire
 * shapes of the two searchable sources. No DOM, no fetch and no hostnames —
 * every URL is derived from the catalog (src/data/registers.ts), so the
 * client script in RegisterSearch.astro only wires events and network I/O
 * to these functions.
 *
 * Three kinds of source, decided per site by `searchModeFor`:
 *
 * - `index` — a static concept-browser site on the hub's own origin. Its
 *   `data/<registerId>/index.json` is fetched and matched in the browser,
 *   across every language of every designation.
 * - `api` — a glossarist-server deployment (`site.apiBase`). The hub queries
 *   `GET <apiBase>/search?q=…&limit=10`, which sends CORS headers, and
 *   re-ranks the hits with the same matcher so one scale orders every source.
 * - `link` — a static site on another origin that sends no CORS headers
 *   (GitHub Pages). Its index cannot be fetched here, so the UI links to the
 *   site's own search page instead of failing silently.
 *
 * The manifest's `conceptUrlTemplate` is NOT the concept page: live manifests
 * publish `{baseUrl}/concepts/{conceptId}.json`, the machine concept
 * document. Human concept pages live under the register's catalog URL.
 */

import type { Register, RegisterSite, RegisterStatus } from '@data/registers'

export type SearchMode = 'index' | 'api' | 'link'

// ── Wire shapes ────────────────────────────────────────────────────────────

/** One concept as a static site publishes it in `data/<registerId>/index.json`. */
export interface IndexConcept {
  id: string
  /** Designations by ISO 639-3 code — one string per language. */
  designations: Record<string, string>
  eng?: string
  status?: string
  groups?: string[]
}

export interface RegisterIndex {
  registerId: string
  schemaVersion?: string
  conceptCount?: number
  concepts: IndexConcept[]
}

/** One designation of one concept, normalized once instead of per keystroke. */
export interface CompiledEntry {
  conceptId: string
  lang: string
  designation: string
  normalized: string
}

export interface CompiledIndex {
  registerId: string
  entries: CompiledEntry[]
}

/** A catalog register as the search plan carries it (no counts, no links beyond the page). */
export interface SearchPlanRegister {
  id: string
  title: string
  status: RegisterStatus
  siteId: string
  /** Register landing URL (`…/dataset/<id>/`); concept pages live beneath it. */
  siteUrl: string
  /** `data/<id>/index.json`; present only for `index`-mode registers. */
  indexUrl?: string
}

/** A catalog site as the search plan carries it. */
export interface SearchPlanSite {
  id: string
  title: string
  url: string
  /** `isotc211.geolexica.org` — the hostname shown in link-out rows. */
  host: string
  /** The site's own search page (it honors `?q=`). */
  searchUrl?: string
  /**
   * The glossarist-server Vocab API search endpoint
   * (`…/v1/search`) — present only for `api`-mode sites. The full endpoint
   * (not the bare API base) so the URL carried in the page answers 200.
   */
  searchEndpoint?: string
}

/** Everything the client needs, rendered as JSON next to the search box. */
export interface SearchPlan {
  sites: SearchPlanSite[]
  registers: SearchPlanRegister[]
  indexRegisterIds: string[]
  apiSiteIds: string[]
  linkRegisterIds: string[]
}

/** A hit of `GET <apiBase>/search` (glossarist-server Vocab API). */
export interface ApiSearchHit {
  register?: string
  uuid?: string
  lang?: string
  designation?: string
  normative_status?: string | null
}

export interface ApiSearchResponse {
  query?: string
  hits?: ApiSearchHit[]
}

export type MatchRank = 'exact' | 'prefix' | 'substring'

export type HitSource = 'index' | 'api'

export interface SearchHit {
  registerId: string
  registerTitle: string
  registerStatus: RegisterStatus
  conceptId: string
  /** The designation that matched, as published, in the language that matched. */
  designation: string
  lang: string
  rank: MatchRank
  source: HitSource
  /** Human concept page on the register's own deployment. */
  url: string
}

export const MAX_RESULTS = 30

/** Hits requested from a glossarist-server deployment per query. */
export const API_HIT_LIMIT = 10

// ── Normalization ──────────────────────────────────────────────────────────

/**
 * Normalize text for matching: Unicode NFKC, lowercase, punctuation and
 * symbols to spaces, whitespace collapsed. The query and every designation
 * go through the same function, so "Luminous flux", "luminous-flux" and
 * "ＬＵＭＩＮＯＵＳ  FLUX" all meet the query "luminous flux". A query that
 * is punctuation only normalizes to an empty string and matches nothing.
 */
export function normalizeText(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// ── Matching and ranking ───────────────────────────────────────────────────

const RANK_ORDER: Record<MatchRank, number> = { exact: 0, prefix: 1, substring: 2 }

/** Rank an already-normalized designation against an already-normalized query. */
export function rankNormalized(normalizedQuery: string, normalizedText: string): MatchRank | null {
  if (!normalizedQuery || !normalizedText) return null
  if (normalizedText === normalizedQuery) return 'exact'
  if (normalizedText.startsWith(normalizedQuery)) return 'prefix'
  if (normalizedText.includes(normalizedQuery)) return 'substring'
  return null
}

/** Rank a raw designation against a raw query (both are normalized here). */
export function rankDesignation(query: string, designation: string): MatchRank | null {
  return rankNormalized(normalizeText(query), normalizeText(designation))
}

const STATUS_ORDER: Record<RegisterStatus, number> = {
  current: 0,
  working: 0,
  superseded: 1,
  historical: 2,
}

/** Code-unit order — the same in every browser and in Node, unlike localeCompare. */
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/**
 * exact > prefix > substring; within a rank current registers before
 * superseded and historical editions (an IALA term exists in nine editions),
 * then the shortest designation, then alphabetical — deterministic for the
 * same input regardless of which source answered first.
 */
export function compareHits(a: SearchHit, b: SearchHit): number {
  return (
    RANK_ORDER[a.rank] - RANK_ORDER[b.rank] ||
    STATUS_ORDER[a.registerStatus] - STATUS_ORDER[b.registerStatus] ||
    a.designation.length - b.designation.length ||
    compareText(a.designation, b.designation) ||
    compareText(a.registerTitle, b.registerTitle) ||
    compareText(a.conceptId, b.conceptId) ||
    compareText(a.lang, b.lang)
  )
}

export function sortHits(hits: SearchHit[]): SearchHit[] {
  return [...hits].sort(compareHits)
}

// ── Static index (same-origin concept-browser sites) ───────────────────────

/**
 * Validate an untrusted `index.json`. Returns null when the payload carries
 * no concept list; individual malformed concepts are skipped rather than
 * failing the register.
 */
export function parseRegisterIndex(value: unknown): RegisterIndex | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  if (!Array.isArray(raw.concepts)) return null

  const concepts: IndexConcept[] = []
  for (const item of raw.concepts) {
    if (!item || typeof item !== 'object') continue
    const concept = item as Record<string, unknown>
    if (typeof concept.id !== 'string' || concept.id === '') continue

    const designations: Record<string, string> = {}
    if (concept.designations && typeof concept.designations === 'object') {
      for (const [lang, text] of Object.entries(concept.designations as Record<string, unknown>)) {
        if (typeof text === 'string' && text !== '') designations[lang] = text
      }
    }
    // Every published index repeats the English designation in a flat `eng`
    // field; it stands in when a register ships no designations map.
    if (Object.keys(designations).length === 0 && typeof concept.eng === 'string') {
      designations.eng = concept.eng
    }

    concepts.push({
      id: concept.id,
      designations,
      status: typeof concept.status === 'string' ? concept.status : undefined,
      groups: Array.isArray(concept.groups)
        ? concept.groups.filter((group): group is string => typeof group === 'string')
        : undefined,
    })
  }

  return {
    registerId: typeof raw.registerId === 'string' ? raw.registerId : '',
    schemaVersion: typeof raw.schemaVersion === 'string' ? raw.schemaVersion : undefined,
    conceptCount: typeof raw.conceptCount === 'number' ? raw.conceptCount : undefined,
    concepts,
  }
}

/** Flatten an index into normalized designations — once per register, not per keystroke. */
export function compileIndex(index: RegisterIndex): CompiledIndex {
  const entries: CompiledEntry[] = []
  for (const concept of index.concepts) {
    for (const [lang, designation] of Object.entries(concept.designations)) {
      const normalized = normalizeText(designation)
      if (!normalized) continue
      entries.push({ conceptId: concept.id, lang, designation, normalized })
    }
  }
  return { registerId: index.registerId, entries }
}

/**
 * Human concept page on the register's own deployment: every concept-browser
 * deployment and glossarist-server front-end serves a register at
 * `…/dataset/<id>/` and its concepts at `concept/<conceptId>/` (verified live
 * for cie-eilv, iala-vocab, dpp and vocab.oimlsmart.org).
 */
export function conceptPageUrl(siteUrl: string, conceptId: string): string {
  const base = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`
  return `${base}concept/${encodeURIComponent(conceptId)}/`
}

function hitFrom(
  register: SearchPlanRegister,
  conceptId: string,
  designation: string,
  lang: string,
  rank: MatchRank,
  source: HitSource,
): SearchHit {
  return {
    registerId: register.id,
    registerTitle: register.title,
    registerStatus: register.status,
    conceptId,
    designation,
    lang,
    rank,
    source,
    url: conceptPageUrl(register.siteUrl, conceptId),
  }
}

/** Match a query against every designation of one compiled register. */
export function searchIndex(
  register: SearchPlanRegister,
  index: CompiledIndex,
  query: string,
): SearchHit[] {
  const normalizedQuery = normalizeText(query)
  if (!normalizedQuery) return []
  const hits: SearchHit[] = []
  for (const entry of index.entries) {
    const rank = rankNormalized(normalizedQuery, entry.normalized)
    if (!rank) continue
    hits.push(hitFrom(register, entry.conceptId, entry.designation, entry.lang, rank, 'index'))
  }
  return hits
}

/** Search several compiled registers and rank the hits together. */
export function searchIndexes(
  sources: Array<{ register: SearchPlanRegister; index: CompiledIndex }>,
  query: string,
): SearchHit[] {
  const hits: SearchHit[] = []
  for (const { register, index } of sources) hits.push(...searchIndex(register, index, query))
  return sortHits(hits)
}

// ── glossarist-server search API ───────────────────────────────────────────

/** `GET <searchEndpoint>?q=<query>&limit=<limit>` — the deployment's Vocab API search. */
export function apiSearchUrl(searchEndpoint: string, query: string, limit = API_HIT_LIMIT): string {
  const endpoint = searchEndpoint.endsWith('/') ? searchEndpoint.slice(0, -1) : searchEndpoint
  return `${endpoint}?q=${encodeURIComponent(query)}&limit=${limit}`
}

/**
 * Map `/v1/search` hits onto catalog registers and rank them with the same
 * matcher as the local indexes. A deployment searches every register it
 * serves, so a hit may name a register that belongs to another site (the
 * OIML deployment also serves the CIE registers) — the catalog decides where
 * the concept page lives. Hits that name no catalog register, carry no
 * designation, or belong to a link-only register are skipped and counted.
 * A server hit the lexical matcher cannot place (stemming, synonyms) keeps
 * server recall in the lowest tier instead of being dropped.
 */
export function apiHitsToSearchHits(
  response: unknown,
  plan: SearchPlan,
  query: string,
): { hits: SearchHit[]; skipped: number } {
  const hits: SearchHit[] = []
  let skipped = 0
  const raw = response as Partial<ApiSearchResponse> | null
  if (!raw || !Array.isArray(raw.hits)) return { hits, skipped }

  const byId = new Map(plan.registers.map((register) => [register.id, register]))
  const linkOnly = new Set(plan.linkRegisterIds)
  const normalizedQuery = normalizeText(query)
  if (!normalizedQuery) return { hits, skipped: raw.hits.length }

  for (const hit of raw.hits) {
    const registerId = typeof hit?.register === 'string' ? hit.register : ''
    const conceptId = typeof hit?.uuid === 'string' ? hit.uuid : ''
    const designation = typeof hit?.designation === 'string' ? hit.designation : ''
    const register = byId.get(registerId)
    if (!register || !conceptId || !designation || linkOnly.has(registerId)) {
      skipped += 1
      continue
    }
    const rank = rankNormalized(normalizedQuery, normalizeText(designation)) ?? 'substring'
    hits.push(hitFrom(register, conceptId, designation, hit.lang ?? 'und', rank, 'api'))
  }
  return { hits, skipped }
}

// ── Merge and cap ──────────────────────────────────────────────────────────

function hitKey(hit: SearchHit): string {
  // One designation per concept and language in a published index, so this
  // is the identity of a hit; local hits come first and win over API hits.
  return `${hit.registerId} ${hit.conceptId} ${hit.lang}`
}

/** Dedupe local and API hits (local wins) and rank them on one scale. */
export function mergeHits(local: SearchHit[], api: SearchHit[]): SearchHit[] {
  const seen = new Set<string>()
  const merged: SearchHit[] = []
  for (const hit of [...local, ...api]) {
    const key = hitKey(hit)
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(hit)
  }
  return sortHits(merged)
}

export interface CappedHits {
  shown: SearchHit[]
  hidden: number
}

/** Keep the first `max` hits; the rest are reported so the UI can say how many. */
export function capHits(hits: SearchHit[], max = MAX_RESULTS): CappedHits {
  if (hits.length <= max) return { shown: [...hits], hidden: 0 }
  return { shown: hits.slice(0, max), hidden: hits.length - max }
}

// ── Plan: which source serves which register ───────────────────────────────

/**
 * How the hub can search a site. A site on the hub's own origin is read from
 * its index directly (no server in the loop); a deployment with a Vocab API
 * is queried through it; a static site on another origin can only be linked
 * to, because its index is not readable across origins.
 */
export function searchModeFor(site: RegisterSite, hubOrigin: string): SearchMode {
  try {
    if (new URL(site.url).origin === hubOrigin) return 'index'
  } catch {
    // A malformed catalog URL cannot be same-origin — fall through.
  }
  return site.apiBase ? 'api' : 'link'
}

/**
 * `<site.url>/data/<id>/index.json` — the search index a static site
 * publishes next to the register manifest (see manifestUrlFor in
 * src/data/registers.ts; kept here so the client module imports the catalog
 * as types only and ships no catalog data).
 */
export function indexUrlFor(site: RegisterSite, registerId: string): string {
  return `${site.url.replace(/\/$/, '')}/data/${registerId}/index.json`
}

/**
 * The plan the page ships to the browser: which registers to fetch, which
 * sites to query, which registers can only be linked to — plus the titles,
 * statuses and URLs the pure functions need to turn hits into links.
 */
export function buildSearchPlan(registers: Register[], hubOrigin: string): SearchPlan {
  const sites = new Map<string, SearchPlanSite>()
  const planRegisters: SearchPlanRegister[] = []
  const indexRegisterIds: string[] = []
  const apiSiteIds: string[] = []
  const linkRegisterIds: string[] = []

  for (const register of registers) {
    const site = register.site
    if (!sites.has(site.id)) {
      sites.set(site.id, {
        id: site.id,
        title: site.title,
        url: site.url,
        host: hostOf(site.url),
        searchUrl: site.searchUrl,
        // The full search endpoint (not the bare API base): the URL is
        // serialized into the page, and the API base root answers 404.
        searchEndpoint: site.apiBase ? `${site.apiBase.replace(/\/$/, '')}/search` : undefined,
      })
    }
    const mode = searchModeFor(site, hubOrigin)
    planRegisters.push({
      id: register.id,
      title: register.title,
      status: register.status,
      siteId: site.id,
      siteUrl: register.siteUrl,
      indexUrl: mode === 'index' ? indexUrlFor(site, register.id) : undefined,
    })
    if (mode === 'index') indexRegisterIds.push(register.id)
    else if (mode === 'api') {
      if (!apiSiteIds.includes(site.id)) apiSiteIds.push(site.id)
    } else linkRegisterIds.push(register.id)
  }

  return {
    sites: [...sites.values()],
    registers: planRegisters,
    indexRegisterIds,
    apiSiteIds,
    linkRegisterIds,
  }
}

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

// ── Link-out rows ──────────────────────────────────────────────────────────

/**
 * A link-only register's own search page, carrying the query when there is
 * one (`/search/?q=…`). Falls back to the site root when the catalog lists
 * no search page for the site.
 */
export function siteSearchUrl(site: SearchPlanSite, query: string): string {
  const base = site.searchUrl ?? site.url
  const trimmed = query.trim()
  if (!trimmed) return base
  return `${base}${base.includes('?') ? '&' : '?'}q=${encodeURIComponent(trimmed)}`
}
