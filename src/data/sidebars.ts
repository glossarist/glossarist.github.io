export interface SidebarItem {
  text: string
  link: string
  collapsed?: boolean
  items?: SidebarItem[]
}

export interface SidebarGroup {
  text: string
  items: SidebarItem[]
  collapsible?: boolean
}

export const sidebars: Record<string, SidebarGroup[]> = {
  '/model/': [
    {
      text: 'Concept Model',
      items: [
        { text: 'Overview', link: '/model/' },
        { text: 'Concepts', link: '/model/concepts' },
        { text: 'Definitions', link: '/model/definitions' },
        { text: 'Supplementary Info', link: '/model/supplementary-info' },
        { text: 'Designations', link: '/model/designations' },
        { text: 'Relationships', link: '/model/relationships' },
        { text: 'Hyperedges', link: '/model/hyperedges' },
        { text: 'Partitive Relations', link: '/model/partitive-relations' },
        { text: 'Generic Relations', link: '/model/generic-relations' },
        { text: 'Sequential Relations', link: '/model/sequential-relations' },
        { text: 'Concept System Types', link: '/model/concept-system-types' },
        { text: 'Sources', link: '/model/sources' },
        { text: 'Datasets & Sections', link: '/model/datasets' },
        { text: 'Non-verbal Entities', link: '/model/non-verbal' },
        { text: 'Recognized Entities', link: '/model/recognized-entities' },
        { text: 'Term Types', link: '/model/term-types' },
        { text: 'Term Formation', link: '/model/term-formation' },
      ],
    },
    {
      text: 'Schemas',
      items: [{ text: 'YAML Schemas', link: '/model/schemas/' }],
    },
  ],
  '/reference/': [
    {
      text: 'Reference',
      items: [
        { text: 'Overview', link: '/reference/' },
        { text: 'Schema Browser', link: '/reference/schema-browser' },
        { text: 'Entity Fields', link: '/reference/entity-fields' },
        { text: 'Ontology Browser', link: '/reference/ontology' },
        { text: 'Standards', link: '/reference/standards' },
        { text: 'ISO 10241-1 Mapping', link: '/reference/iso-10241-1-mapping' },
        { text: 'ISO 12620 Mapping', link: '/reference/iso-12620-mapping' },
      ],
    },
    {
      text: 'ISO Standards',
      items: [
        { text: 'ISO 10241-1 — Terminology Entries', link: '/reference/standards/iso-10241-1' },
        { text: 'ISO 704 — Principles & Methods', link: '/reference/standards/iso-704' },
        { text: 'ISO 30042 — TBX Format', link: '/reference/standards/iso-30042' },
        { text: 'ISO 12620 — Data Categories', link: '/reference/standards/iso-12620' },
        { text: 'ISO 25964 — Thesauri', link: '/reference/standards/iso-25964' },
      ],
    },
  ],
  '/docs/software/': [
    {
      text: 'Software',
      items: [
        { text: 'Overview', link: '/docs/software/' },
        { text: 'Concept Browser', link: '/docs/software/concept-browser' },
        { text: 'Glossarist Server', link: '/docs/software/glossarist-server' },
        { text: 'Glossarist SPARQL', link: '/docs/software/glossarist-sparql' },
        { text: 'Glossarist MCP', link: '/docs/software/glossarist-mcp' },
        { text: 'Glossarist Term', link: '/docs/software/glossarist-term' },
        { text: 'Desktop App', link: '/docs/software/desktop' },
        { text: 'Glossarist Ruby', link: '/docs/software/glossarist-ruby' },
        { text: 'Glossarist JS', link: '/docs/software/glossarist-js' },
      ],
    },
  ],
  '/docs/software/desktop': [
    {
      text: 'Desktop App',
      items: [
        { text: 'Overview', link: '/docs/software/desktop' },
        { text: 'Installation', link: '/docs/software/desktop/getting-started/installation' },
        { text: 'First Launch', link: '/docs/software/desktop/getting-started/initial-setup' },
      ],
    },
    {
      text: 'Tutorials',
      items: [
        { text: 'Making a Change', link: '/docs/software/desktop/tutorials/create-change-request' },
        {
          text: 'Reviewing a Change',
          link: '/docs/software/desktop/tutorials/review-change-request',
        },
        { text: 'Linking Concepts', link: '/docs/software/desktop/tutorials/linking-concepts' },
      ],
    },
    {
      text: 'Interface',
      items: [
        { text: 'Modules', link: '/docs/software/desktop/ui/modules/' },
        { text: 'Panels', link: '/docs/software/desktop/ui/panels/' },
        { text: 'Widgets', link: '/docs/software/desktop/ui/widgets/' },
      ],
    },
    {
      text: 'Topics',
      items: [
        { text: 'Synchronization', link: '/docs/software/desktop/topics/synchronization' },
        {
          text: 'Concept Relationships',
          link: '/docs/software/desktop/topics/concept-relationships',
        },
        { text: 'Application Settings', link: '/docs/software/desktop/topics/settings' },
      ],
    },
  ],
  '/docs/spec/': [
    {
      text: 'Specifications',
      items: [
        { text: 'Overview', link: '/docs/spec/' },
        { text: 'GLOSS 1.0 Ontology', link: '/docs/spec/gloss' },
        { text: 'ISO 19135 Conformance', link: '/docs/spec/conformance-19135' },
        { text: 'Whitepaper', link: '/docs/spec/whitepaper' },
      ],
    },
  ],
  '/docs/cookbook/': [
    {
      text: 'Cookbooks',
      items: [
        { text: 'Overview', link: '/docs/cookbook/' },
        { text: 'SPARQL Cookbook', link: '/docs/cookbook/sparql' },
        { text: 'Semantic-Search Cookbook', link: '/docs/cookbook/semantic' },
      ],
    },
  ],
  '/docs/core-concepts/': [
    {
      text: 'Core Concepts',
      items: [
        { text: 'Overview', link: '/docs/core-concepts/' },
        { text: 'Why Concept System?', link: '/docs/core-concepts/intro-to-concept-systems' },
        { text: 'Concepts & Terms', link: '/docs/core-concepts/concepts-and-terms' },
        { text: 'Concept System as a Register', link: '/docs/core-concepts/registers' },
      ],
    },
  ],
  '/docs/adopt/': [
    {
      text: 'Adopting Glossarist',
      items: [
        { text: 'Overview', link: '/docs/adopt/' },
        { text: 'Quickstart (5 minutes)', link: '/docs/adopt/quickstart' },
        { text: '1. Concept Management Principles', link: '/docs/adopt/1-workflows/' },
        { text: '2. Infrastructure Setup', link: '/docs/adopt/2-infrastructure/' },
        { text: '3. Migrating Existing Data', link: '/docs/adopt/3-migration/' },
      ],
    },
  ],
}

export function sidebarFor(pathname: string): SidebarGroup[] {
  const match = Object.keys(sidebars)
    .filter((prefix) => pathname.startsWith(prefix))
    .sort((a, b) => b.length - a.length)[0]
  return match ? sidebars[match] : []
}

export interface PagerLink {
  text: string
  link: string
}

export interface Pager {
  prev: PagerLink | null
  next: PagerLink | null
}

function normalizePath(p: string): string {
  let n = p
  if (n.endsWith('.html')) n = n.slice(0, -5)
  if (n === '') return '/'
  if (n !== '/' && n.endsWith('/')) n = n.slice(0, -1)
  return n
}

/**
 * Previous/next links for a page, derived from the sidebar order (the same
 * source the sidebar renders, and the VitePress predecessor's `prev`/`next`
 * behaviour). Groups are flattened in display order; the current page is
 * located by normalized pathname. Returns `{ prev: null, next: null }` when
 * the page is not part of a documented section.
 */
export function pagerFor(pathname: string): Pager {
  const sidebar = sidebarFor(pathname)
  const items = sidebar.flatMap((group) => group.items)
  const current = normalizePath(pathname)
  const index = items.findIndex((item) => normalizePath(item.link) === current)
  if (index === -1) return { prev: null, next: null }
  return {
    prev: index > 0 ? items[index - 1] : null,
    next: index < items.length - 1 ? items[index + 1] : null,
  }
}
