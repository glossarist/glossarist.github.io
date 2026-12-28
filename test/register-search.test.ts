import { describe, it, expect } from 'vitest'
import snapshot from '../src/data/register-manifests.json'
import {
  registerSites,
  resolveRegisters,
  type RegisterSite,
  type RegisterSnapshots,
} from '../src/data/registers'
import {
  API_HIT_LIMIT,
  MAX_RESULTS,
  apiHitsToSearchHits,
  apiSearchUrl,
  buildSearchPlan,
  capHits,
  compileIndex,
  indexUrlFor,
  mergeHits,
  normalizeText,
  parseRegisterIndex,
  rankDesignation,
  rankNormalized,
  searchIndex,
  searchIndexes,
  searchModeFor,
  siteSearchUrl,
  sortHits,
  conceptPageUrl,
  type RegisterIndex,
  type SearchHit,
  type SearchPlan,
  type SearchPlanRegister,
  type SearchPlanSite,
} from '../src/lib/register-search'

const HUB = 'https://www.glossarist.org'

const resolved = resolveRegisters(snapshot as RegisterSnapshots)
const site = (id: string): RegisterSite => {
  const found = registerSites.find((s) => s.id === id)
  if (!found) throw new Error(`no site ${id}`)
  return found
}

// ── Fixtures ───────────────────────────────────────────────────────────────

function planRegister(overrides: Partial<SearchPlanRegister> = {}): SearchPlanRegister {
  return {
    id: 'cie-2020',
    title: 'CIE S 017:2020 ILV',
    status: 'current',
    siteId: 'cie-eilv',
    siteUrl: 'https://www.glossarist.org/cie-eilv/dataset/cie-2020/',
    indexUrl: 'https://www.glossarist.org/cie-eilv/data/cie-2020/index.json',
    ...overrides,
  }
}

const planSite = (overrides: Partial<SearchPlanSite> = {}): SearchPlanSite => ({
  id: 'isotc211',
  title: 'ISO/TC 211 Glossary',
  url: 'https://isotc211.geolexica.org/',
  host: 'isotc211.geolexica.org',
  searchUrl: 'https://isotc211.geolexica.org/search/',
  ...overrides,
})

/** A trimmed copy of a real `data/<id>/index.json` — one designation per language. */
const cieIndex: RegisterIndex = {
  registerId: 'cie-2020',
  schemaVersion: '1.0.0',
  conceptCount: 4,
  concepts: [
    {
      id: '17-21-001',
      designations: { eng: 'electromagnetic radiation' },
      eng: 'electromagnetic radiation',
      status: 'valid',
      groups: ['21'],
    },
    {
      id: '17-21-050',
      designations: { eng: 'luminous flux', fra: 'flux lumineux', deu: 'Lichtstrom' },
      eng: 'luminous flux',
      status: 'valid',
    },
    {
      id: '17-21-051',
      designations: { eng: 'luminous flux density' },
      eng: 'luminous flux density',
      status: 'valid',
    },
    {
      id: '17-21-052',
      designations: { eng: "Abney's law" },
      eng: "Abney's law",
      status: 'retired',
    },
  ],
}

const cieCompiled = compileIndex(cieIndex)

const ialaRegister = planRegister({
  id: 'iala-2012',
  title: 'IALA Dictionary 2012 Revision',
  status: 'superseded',
  siteId: 'iala-vocab',
  siteUrl: 'https://www.glossarist.org/iala-vocab/dataset/iala-2012/',
  indexUrl: 'https://www.glossarist.org/iala-vocab/data/iala-2012/index.json',
})

const ialaCompiled = compileIndex({
  registerId: 'iala-2012',
  concepts: [
    { id: '1-1-010', designations: { eng: 'luminous flux', fra: 'flux lumineux' } },
    { id: '1-1-020', designations: { eng: 'lighthouse luminous range' } },
    { id: '1-1-030', designations: { eng: 'luminous range' } },
  ],
})

function hit(overrides: Partial<SearchHit>): SearchHit {
  return {
    registerId: 'cie-2020',
    registerTitle: 'CIE S 017:2020 ILV',
    registerStatus: 'current',
    conceptId: '17-21-050',
    designation: 'luminous flux',
    lang: 'eng',
    rank: 'exact',
    source: 'index',
    url: 'https://www.glossarist.org/cie-eilv/dataset/cie-2020/concept/17-21-050/',
    ...overrides,
  }
}

// ── normalizeText ──────────────────────────────────────────────────────────

describe('normalizeText', () => {
  it('lowercases and turns punctuation into spaces', () => {
    expect(normalizeText('Luminous-Flux, (of a source)')).toBe('luminous flux of a source')
    expect(normalizeText("Abney's law")).toBe('abney s law')
  })

  it('applies Unicode NFKC: full-width letters, ligatures, ideographic spaces', () => {
    expect(normalizeText('ＬＵＭＩＮＯＵＳ　ＦＬＵＸ')).toBe('luminous flux')
    expect(normalizeText('ﬁbre')).toBe('fibre')
  })

  it('strips symbols but keeps letters, digits and diacritics', () => {
    expect(normalizeText('°C')).toBe('c')
    expect(normalizeText('unité')).toBe('unité')
    expect(normalizeText('17-21-050')).toBe('17 21 050')
  })

  it('collapses whitespace and trims', () => {
    expect(normalizeText('  luminous \n\t flux  ')).toBe('luminous flux')
  })

  it('returns an empty string for empty, whitespace-only and punctuation-only text', () => {
    expect(normalizeText('')).toBe('')
    expect(normalizeText('   ')).toBe('')
    expect(normalizeText('!!! — …')).toBe('')
    expect(normalizeText('（）')).toBe('')
  })
})

// ── Matching and ranking ───────────────────────────────────────────────────

describe('rankNormalized / rankDesignation', () => {
  it('ranks exact, then prefix, then substring, and nothing else', () => {
    expect(rankNormalized('luminous flux', 'luminous flux')).toBe('exact')
    expect(rankNormalized('luminous', 'luminous flux density')).toBe('prefix')
    expect(rankNormalized('flux', 'luminous flux density')).toBe('substring')
    expect(rankNormalized('luminous flux', 'flux')).toBeNull()
  })

  it('normalizes both sides so punctuation, case and width never hide a match', () => {
    expect(rankDesignation('Luminous-Flux', 'luminous flux')).toBe('exact')
    expect(rankDesignation("abney's law", 'Abney’s law')).toBe('exact')
    expect(rankDesignation('ＦＬＵＸ', 'luminous flux')).toBe('substring')
  })

  it('matches non-Latin scripts word-initially', () => {
    expect(rankDesignation('術語', '術語集')).toBe('prefix')
    expect(rankDesignation('ライト', '光束')).toBeNull()
  })

  it('returns null for an empty query or designation', () => {
    expect(rankNormalized('', 'luminous flux')).toBeNull()
    expect(rankNormalized('luminous', '')).toBeNull()
    expect(rankDesignation('!!!', 'luminous flux')).toBeNull()
  })
})

describe('compareHits / sortHits', () => {
  it('orders exact before prefix before substring', () => {
    const hits = [
      hit({ conceptId: 'c', designation: 'luminous flux density', rank: 'prefix' }),
      hit({ conceptId: 'd', designation: 'amplitude of the luminous flux', rank: 'substring' }),
      hit({ conceptId: 'a', designation: 'luminous flux', rank: 'exact' }),
    ]
    expect(sortHits(hits).map((h) => h.conceptId)).toEqual(['a', 'c', 'd'])
  })

  it('puts current registers before superseded and historical editions within a rank', () => {
    const hits = [
      hit({ registerStatus: 'superseded', designation: 'flux' }),
      hit({ registerStatus: 'historical', designation: 'flux' }),
      hit({ registerStatus: 'current', designation: 'flux' }),
    ]
    expect(sortHits(hits).map((h) => h.registerStatus)).toEqual([
      'current',
      'superseded',
      'historical',
    ])
  })

  it('breaks ties by shortest designation, then designation, register title, concept id', () => {
    const hits = [
      hit({ conceptId: 'b', designation: 'luminous flux density' }),
      hit({ conceptId: 'c', designation: 'luminous flux', registerTitle: 'Zeta' }),
      hit({ conceptId: 'a', designation: 'luminous flux', registerTitle: 'Alpha' }),
    ]
    expect(sortHits(hits).map((h) => h.conceptId)).toEqual(['a', 'c', 'b'])
    expect(
      sortHits([hit({ conceptId: 'b' }), hit({ conceptId: 'a' })]).map((h) => h.conceptId),
    ).toEqual(['a', 'b'])
  })
})

// ── Static index wire shape ────────────────────────────────────────────────

describe('parseRegisterIndex', () => {
  it('reads the published index.json shape and ignores fields it does not use', () => {
    const index = parseRegisterIndex({
      registerId: 'cie-2020',
      schemaVersion: '1.0.0',
      conceptCount: 1,
      chunkSize: 500,
      chunks: [{ file: 'index-0000.json', count: 1, hash: 'abc' }],
      concepts: [
        {
          id: '17-21-001',
          designations: { eng: 'electromagnetic radiation' },
          eng: 'electromagnetic radiation',
          status: 'valid',
          groups: ['21'],
        },
      ],
    })
    expect(index).toEqual({
      registerId: 'cie-2020',
      schemaVersion: '1.0.0',
      conceptCount: 1,
      concepts: [
        {
          id: '17-21-001',
          designations: { eng: 'electromagnetic radiation' },
          status: 'valid',
          groups: ['21'],
        },
      ],
    })
  })

  it('returns null when there is no concept list', () => {
    expect(parseRegisterIndex(null)).toBeNull()
    expect(parseRegisterIndex('nope')).toBeNull()
    expect(parseRegisterIndex({ registerId: 'x' })).toBeNull()
    expect(parseRegisterIndex({ concepts: 'not-a-list' })).toBeNull()
  })

  it('skips malformed concepts and non-string designations instead of failing', () => {
    const index = parseRegisterIndex({
      concepts: [
        null,
        { id: 17, designations: { eng: 'no string id' } },
        { id: 'ok', designations: { eng: 'fine', fra: 42, deu: null } },
        { id: 'flat', eng: 'only the flat field' },
      ],
    })
    expect(index?.concepts).toHaveLength(2)
    expect(index?.concepts[0].designations).toEqual({ eng: 'fine' })
    expect(index?.concepts[1].designations).toEqual({ eng: 'only the flat field' })
    expect(index?.registerId).toBe('')
  })
})

describe('compileIndex', () => {
  it('flattens every language of every concept and normalizes once', () => {
    expect(cieCompiled.entries).toEqual([
      {
        conceptId: '17-21-001',
        lang: 'eng',
        designation: 'electromagnetic radiation',
        normalized: 'electromagnetic radiation',
      },
      {
        conceptId: '17-21-050',
        lang: 'eng',
        designation: 'luminous flux',
        normalized: 'luminous flux',
      },
      {
        conceptId: '17-21-050',
        lang: 'fra',
        designation: 'flux lumineux',
        normalized: 'flux lumineux',
      },
      { conceptId: '17-21-050', lang: 'deu', designation: 'Lichtstrom', normalized: 'lichtstrom' },
      {
        conceptId: '17-21-051',
        lang: 'eng',
        designation: 'luminous flux density',
        normalized: 'luminous flux density',
      },
      {
        conceptId: '17-21-052',
        lang: 'eng',
        designation: "Abney's law",
        normalized: 'abney s law',
      },
    ])
  })

  it('drops designations that normalize to nothing', () => {
    const compiled = compileIndex({
      registerId: 'x',
      concepts: [{ id: 'a', designations: { eng: '—', fra: '°', deu: 'term' } }],
    })
    expect(compiled.entries.map((e) => e.lang)).toEqual(['deu'])
  })
})

describe('searchIndex', () => {
  const register = planRegister()

  it('matches designations in every language, not just English', () => {
    const german = searchIndex(register, cieCompiled, 'lichtstrom')
    expect(german).toHaveLength(1)
    expect(german[0]).toMatchObject({
      registerId: 'cie-2020',
      registerTitle: 'CIE S 017:2020 ILV',
      registerStatus: 'current',
      conceptId: '17-21-050',
      designation: 'Lichtstrom',
      lang: 'deu',
      rank: 'exact',
      source: 'index',
    })
    expect(searchIndex(register, cieCompiled, 'FLUX LUMINEUX')[0]).toMatchObject({
      lang: 'fra',
      rank: 'exact',
    })
    expect(searchIndex(register, cieCompiled, 'flux lumineux')[0].designation).toBe('flux lumineux')
  })

  it('links to the concept page under the register page', () => {
    expect(searchIndex(register, cieCompiled, 'lichtstrom')[0].url).toBe(
      'https://www.glossarist.org/cie-eilv/dataset/cie-2020/concept/17-21-050/',
    )
  })

  it('returns one hit per matching designation, ranked', () => {
    const hits = searchIndex(register, cieCompiled, 'luminous flux')
    expect(hits.map((h) => [h.conceptId, h.lang, h.rank])).toEqual([
      ['17-21-050', 'eng', 'exact'],
      ['17-21-051', 'eng', 'prefix'],
    ])
  })

  it('matches across punctuation and case', () => {
    expect(searchIndex(register, cieCompiled, "Abney's law")[0]).toMatchObject({
      conceptId: '17-21-052',
      rank: 'exact',
    })
    expect(searchIndex(register, cieCompiled, 'ABNEY’S LAW')[0].conceptId).toBe('17-21-052')
    expect(searchIndex(register, cieCompiled, 'abney')[0].rank).toBe('prefix')
    expect(searchIndex(register, cieCompiled, 'Lichtstrom')[0].lang).toBe('deu')
  })

  it('returns nothing for an empty, whitespace or punctuation-only query', () => {
    expect(searchIndex(register, cieCompiled, '')).toEqual([])
    expect(searchIndex(register, cieCompiled, '   ')).toEqual([])
    expect(searchIndex(register, cieCompiled, '?!')).toEqual([])
    expect(searchIndex(register, cieCompiled, '（）')).toEqual([])
  })

  it('returns nothing when no designation matches', () => {
    expect(searchIndex(register, cieCompiled, 'photosynthesis')).toEqual([])
  })
})

describe('searchIndexes', () => {
  const sources = [
    { register: planRegister(), index: cieCompiled },
    { register: ialaRegister, index: ialaCompiled },
  ]

  it('ranks hits across registers: exact first, current register before superseded', () => {
    const hits = searchIndexes(sources, 'luminous flux')
    expect(hits.map((h) => `${h.registerId}:${h.conceptId}:${h.rank}`)).toEqual([
      'cie-2020:17-21-050:exact',
      'iala-2012:1-1-010:exact',
      'cie-2020:17-21-051:prefix',
    ])
  })

  it('is deterministic regardless of source order', () => {
    const forward = searchIndexes(sources, 'flux')
    const backward = searchIndexes([...sources].reverse(), 'flux')
    expect(backward).toEqual(forward)
    expect(forward.length).toBeGreaterThan(2)
  })

  it('returns nothing for an empty query', () => {
    expect(searchIndexes(sources, '')).toEqual([])
  })
})

// ── glossarist-server search API ───────────────────────────────────────────

describe('apiSearchUrl', () => {
  it('builds GET <searchEndpoint>?q=…&limit=10 from the plan search endpoint', () => {
    expect(apiSearchUrl('https://vocab.oimlsmart.org/v1/search', 'luminous flux')).toBe(
      `https://vocab.oimlsmart.org/v1/search?q=luminous%20flux&limit=${API_HIT_LIMIT}`,
    )
    expect(API_HIT_LIMIT).toBe(10)
  })

  it('tolerates a trailing slash on the endpoint and a custom limit', () => {
    expect(apiSearchUrl('https://vocab.oimlsmart.org/v1/search/', 'unit', 5)).toBe(
      'https://vocab.oimlsmart.org/v1/search?q=unit&limit=5',
    )
  })
})

describe('apiHitsToSearchHits', () => {
  const plan = buildSearchPlan(resolved, HUB)

  it('maps the live response shape onto catalog registers and ranks it', () => {
    const { hits, skipped } = apiHitsToSearchHits(
      {
        query: 'unit',
        hits: [
          {
            register: 'vim-2012',
            uuid: '2.1',
            lang: 'eng',
            designation: 'unit of measurement',
            normative_status: null,
          },
          { register: 'si-units', uuid: 'u1', lang: 'fra', designation: 'unité' },
        ],
        entities: [],
      },
      plan,
      'unit',
    )
    expect(skipped).toBe(0)
    expect(hits).toHaveLength(2)
    expect(hits[0]).toMatchObject({
      registerId: 'vim-2012',
      registerTitle: 'OIML V 2-200:2012',
      conceptId: '2.1',
      designation: 'unit of measurement',
      lang: 'eng',
      rank: 'prefix',
      source: 'api',
    })
    expect(hits[0].url).toBe('https://vocab.oimlsmart.org/vocab/dataset/vim-2012/concept/2.1/')
    expect(hits[1]).toMatchObject({
      registerId: 'si-units',
      registerTitle: 'SI Units',
      designation: 'unité',
      lang: 'fra',
      rank: 'prefix',
    })
    expect(hits[1].url).toBe('https://vocab.oimlsmart.org/vocab/dataset/si-units/concept/u1/')
    // Both registers are current and both hits are prefix matches: the
    // shorter designation ("unité") comes first.
    const sorted = sortHits(hits)
    expect(sorted.map((h) => h.registerId)).toEqual(['si-units', 'vim-2012'])
  })

  it('sends a hit to the site that owns the register, not to the API deployment', () => {
    // The OIML deployment also serves the CIE registers; the catalog places them on cie-eilv.
    const { hits } = apiHitsToSearchHits(
      { hits: [{ register: 'cie-2020', uuid: '17-27-115', designation: 'luminous flux' }] },
      plan,
      'luminous flux',
    )
    expect(hits[0].url).toBe(
      'https://www.glossarist.org/cie-eilv/dataset/cie-2020/concept/17-27-115/',
    )
    expect(hits[0]).toMatchObject({
      registerTitle: 'CIE S 017:2020 ILV',
      lang: 'und',
      rank: 'exact',
    })
  })

  it('skips hits that name no catalog register, lack an id or designation, or are link-only', () => {
    const { hits, skipped } = apiHitsToSearchHits(
      {
        hits: [
          { register: 'no-such-register', uuid: '1', designation: 'unit' },
          { register: 'vim-2012', designation: 'unit of measurement' },
          { register: 'vim-2012', uuid: '2.1' },
          { register: 'isotc211', uuid: '2', designation: 'abbreviation' },
          null,
          { register: 'vim-2012', uuid: '2.1', designation: 'unit of measurement' },
        ],
      },
      plan,
      'unit',
    )
    expect(skipped).toBe(5)
    expect(hits.map((h) => h.registerId)).toEqual(['vim-2012'])
  })

  it('keeps a server hit the lexical matcher cannot place, in the lowest tier', () => {
    const { hits } = apiHitsToSearchHits(
      { hits: [{ register: 'vim-2012', uuid: '2.1', designation: 'mesurande' }] },
      plan,
      'measure',
    )
    expect(hits).toHaveLength(1)
    expect(hits[0].rank).toBe('substring')
  })

  it('returns nothing for a malformed response or an empty query', () => {
    expect(apiHitsToSearchHits(null, plan, 'unit')).toEqual({ hits: [], skipped: 0 })
    expect(apiHitsToSearchHits({ hits: 'nope' }, plan, 'unit')).toEqual({ hits: [], skipped: 0 })
    expect(apiHitsToSearchHits({ hits: [{ register: 'vim-2012' }] }, plan, '!!!')).toEqual({
      hits: [],
      skipped: 1,
    })
  })
})

// ── Merge and cap ──────────────────────────────────────────────────────────

describe('mergeHits', () => {
  it('drops an API hit the local index already found and keeps the local one', () => {
    const local = [hit({ rank: 'exact', source: 'index' })]
    const api = [
      hit({ rank: 'exact', source: 'api' }),
      hit({
        conceptId: '17-21-051',
        designation: 'luminous flux density',
        rank: 'prefix',
        source: 'api',
      }),
    ]
    const merged = mergeHits(local, api)
    expect(merged).toHaveLength(2)
    expect(merged[0].source).toBe('index')
    expect(merged[1]).toMatchObject({ conceptId: '17-21-051', source: 'api' })
  })

  it('keeps the same concept in another language', () => {
    const merged = mergeHits(
      [hit()],
      [hit({ lang: 'fra', designation: 'flux lumineux', source: 'api' })],
    )
    expect(merged.map((h) => h.lang).sort()).toEqual(['eng', 'fra'])
  })

  it('ranks both sources on one scale', () => {
    const merged = mergeHits(
      [hit({ conceptId: 'a', designation: 'amplitude of the luminous flux', rank: 'substring' })],
      [hit({ conceptId: 'b', designation: 'luminous flux', rank: 'exact', source: 'api' })],
    )
    expect(merged.map((h) => h.conceptId)).toEqual(['b', 'a'])
  })
})

describe('capHits', () => {
  it('caps the displayed results at 30 and reports the rest', () => {
    const hits = Array.from({ length: 45 }, (_, i) =>
      hit({ conceptId: `c${i}`, designation: `term ${String(i).padStart(2, '0')}` }),
    )
    const { shown, hidden } = capHits(hits)
    expect(MAX_RESULTS).toBe(30)
    expect(shown).toHaveLength(30)
    expect(hidden).toBe(15)
    expect(shown[0]).toBe(hits[0])
  })

  it('shows everything under the cap and honors a custom cap', () => {
    expect(capHits([hit()])).toEqual({ shown: [hit()], hidden: 0 })
    expect(capHits([], 5)).toEqual({ shown: [], hidden: 0 })
    expect(capHits([hit(), hit({ conceptId: 'b' }), hit({ conceptId: 'c' })], 2)).toMatchObject({
      hidden: 1,
    })
  })
})

// ── URLs ───────────────────────────────────────────────────────────────────

describe('indexUrlFor', () => {
  it('points at the index.json next to the register manifest', () => {
    expect(indexUrlFor(site('cie-eilv'), 'cie-2020')).toBe(
      'https://www.glossarist.org/cie-eilv/data/cie-2020/index.json',
    )
    expect(indexUrlFor(site('unidpp'), 'dpp')).toBe(
      'https://www.glossarist.org/dpp/data/dpp/index.json',
    )
  })
})

describe('conceptPageUrl', () => {
  it('builds the concept page under the register page', () => {
    expect(
      conceptPageUrl('https://www.glossarist.org/cie-eilv/dataset/cie-2020/', '17-21-050'),
    ).toBe('https://www.glossarist.org/cie-eilv/dataset/cie-2020/concept/17-21-050/')
    expect(conceptPageUrl('https://vocab.oimlsmart.org/vocab/dataset/vim-2012', '2.1')).toBe(
      'https://vocab.oimlsmart.org/vocab/dataset/vim-2012/concept/2.1/',
    )
  })

  it('percent-encodes characters that are not path-safe', () => {
    expect(conceptPageUrl('https://example.org/dataset/a/', 'a b/c?d')).toBe(
      'https://example.org/dataset/a/concept/a%20b%2Fc%3Fd/',
    )
  })
})

describe('siteSearchUrl', () => {
  it('links to the site search page, carrying the query when there is one', () => {
    const isotc = planSite()
    expect(siteSearchUrl(isotc, '')).toBe('https://isotc211.geolexica.org/search/')
    expect(siteSearchUrl(isotc, 'luminous flux')).toBe(
      'https://isotc211.geolexica.org/search/?q=luminous%20flux',
    )
    expect(siteSearchUrl(isotc, '  catégorie ')).toBe(
      'https://isotc211.geolexica.org/search/?q=cat%C3%A9gorie',
    )
  })

  it('falls back to the site URL and appends with & when the base already has a query', () => {
    expect(siteSearchUrl(planSite({ searchUrl: undefined }), 'term')).toBe(
      'https://isotc211.geolexica.org/?q=term',
    )
    expect(
      siteSearchUrl(
        planSite({ searchUrl: 'https://isotc211.geolexica.org/search/?lang=eng' }),
        'term',
      ),
    ).toBe('https://isotc211.geolexica.org/search/?lang=eng&q=term')
  })
})

// ── Plan: which source serves which register ───────────────────────────────

describe('searchModeFor', () => {
  it('reads a same-origin static site from its index', () => {
    expect(searchModeFor(site('cie-eilv'), HUB)).toBe('index')
    expect(searchModeFor(site('iala-vocab'), HUB)).toBe('index')
    expect(searchModeFor(site('unidpp'), HUB)).toBe('index')
  })

  it('queries a deployment with a Vocab API through that API', () => {
    expect(searchModeFor(site('vim'), HUB)).toBe('api')
    expect(
      searchModeFor(
        { ...site('cie-eilv'), apiBase: 'https://www.glossarist.org/cie-eilv/v1' },
        HUB,
      ),
    ).toBe('index')
  })

  it('can only link to a static site on another origin', () => {
    expect(searchModeFor(site('isotc211'), HUB)).toBe('link')
    expect(searchModeFor(site('osgeo'), HUB)).toBe('link')
  })

  it('treats a malformed catalog URL as unreachable rather than throwing', () => {
    expect(searchModeFor({ id: 'x', title: 'X', url: 'not a url' }, HUB)).toBe('link')
  })
})

describe('buildSearchPlan (the catalog, built on www.glossarist.org)', () => {
  const plan = buildSearchPlan(resolved, HUB)

  it('fetches the twelve same-origin indexes', () => {
    expect([...plan.indexRegisterIds].sort()).toEqual([
      'cie-2011',
      'cie-2020',
      'dpp',
      'iala-1970-89',
      'iala-2009',
      'iala-2012',
      'iala-2015',
      'iala-2016',
      'iala-2017',
      'iala-2018',
      'iala-2022',
      'iala-2023',
    ])
  })

  it('queries the OIML deployment through its API and links out to the two GitHub Pages sites', () => {
    expect(plan.apiSiteIds).toEqual(['vim'])
    expect(plan.linkRegisterIds).toEqual(['isotc211', 'osgeo'])
  })

  it('gives every register its title, status and page, and only index registers an index URL', () => {
    expect(plan.registers).toHaveLength(resolved.length)
    for (const entry of plan.registers) {
      const register = resolved.find((r) => r.id === entry.id)
      expect(entry.title, entry.id).toBe(register?.title)
      expect(entry.status, entry.id).toBe(register?.status)
      expect(entry.siteUrl, entry.id).toBe(register?.siteUrl)
      if (plan.indexRegisterIds.includes(entry.id)) {
        expect(entry.indexUrl, entry.id).toBe(indexUrlFor(register!.site, entry.id))
      } else {
        expect(entry.indexUrl, entry.id).toBeUndefined()
      }
    }
    expect(plan.registers.find((r) => r.id === 'cie-2020')?.indexUrl).toBe(
      'https://www.glossarist.org/cie-eilv/data/cie-2020/index.json',
    )
  })

  it('carries each site hostname, search page and search endpoint from the catalog', () => {
    expect(plan.sites).toHaveLength(registerSites.length)
    const vim = plan.sites.find((s) => s.id === 'vim')
    expect(vim).toMatchObject({
      title: 'OIML Vocabularies',
      url: 'https://vocab.oimlsmart.org/',
      host: 'vocab.oimlsmart.org',
      searchUrl: 'https://vocab.oimlsmart.org/vocab/search/',
      searchEndpoint: 'https://vocab.oimlsmart.org/v1/search',
    })
    expect(plan.sites.find((s) => s.id === 'isotc211')).toMatchObject({
      host: 'isotc211.geolexica.org',
      searchUrl: 'https://isotc211.geolexica.org/search/',
    })
    expect(plan.sites.find((s) => s.id === 'isotc211')?.searchEndpoint).toBeUndefined()
  })

  it('serializes to JSON with no undefined fields dropped silently', () => {
    const round = JSON.parse(JSON.stringify(plan)) as SearchPlan
    expect(round).toEqual(plan)
  })
})

describe('buildSearchPlan (a hub on another origin)', () => {
  it('reads no index, uses the API deployment and links out to everything else', () => {
    const plan = buildSearchPlan(resolved, 'https://example.org')
    expect(plan.indexRegisterIds).toEqual([])
    expect(plan.apiSiteIds).toEqual(['vim'])
    const apiServed = resolved.filter((r) => r.siteId === 'vim').map((r) => r.id)
    expect(plan.linkRegisterIds).toHaveLength(resolved.length - apiServed.length)
    expect(plan.linkRegisterIds).toContain('cie-2020')
    expect(plan.linkRegisterIds).toContain('isotc211')
    expect(plan.linkRegisterIds).not.toContain('vim-2012')
    expect(plan.registers.every((r) => r.indexUrl === undefined)).toBe(true)
  })
})
