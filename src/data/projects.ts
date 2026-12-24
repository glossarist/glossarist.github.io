export interface Project {
  name: string
  slug: string
  // Offline fallback only — scripts/generate-project-versions.mjs
  // overwrites this with the latest GitHub release at build time
  // (src/data/project-versions.json). Never update by hand for release
  // display; bump here only when a release lands and you need the
  // fallback to be accurate.
  version: string
  description: string
  github: string
  docs?: string
  featured: boolean
  category: string
}

export const projects: Project[] = [
  {
    name: 'concept-browser',
    slug: 'concept-browser',
    version: 'v0.8.23',
    description:
      'Statically deployable SPA for browsing terminology datasets. One-command init scaffold, multi-dataset multilingual browsing, 3D relation sphere, edition series, dataset groups, sections tree, math rendering, per-concept RDF/SHACL outputs, and optional live server panels (Ask, SPARQL with shareable query permalinks, Agents, Conformance, Recognized Entities, Proposals).',
    github: 'https://github.com/glossarist/concept-browser',
    featured: true,
    category: 'Publish',
  },
  {
    name: 'glossarist-server',
    slug: 'glossarist-server',
    version: 'v0.1.0',
    description:
      'Dynamic serving tier on Cloudflare Workers (plus a 60-second zero-account local sandbox). Serves any concept-browser build alongside REST API + interactive /docs explorer, SPARQL with named graphs, MCP for AI agents, cited Ask answers, verifiable credentials with status-list revocation, DCAT/PROV catalogs, a public /changelog and API stability policy, and bundled GLOSS/re/units ontologies.',
    github: 'https://github.com/glossarist/glossarist-server',
    featured: true,
    category: 'Serve',
  },
  {
    name: 'glossarist-sparql',
    slug: 'glossarist-sparql',
    version: 'v0.2.1',
    description:
      'Zero-dependency TypeScript SPARQL 1.1 read engine and dictionary-encoded quadstore for Glossarist RDF graphs. Supports SELECT/ASK/CONSTRUCT/DESCRIBE, property paths, aggregates, GRAPH and FROM NAMED named graphs, and explicit cost limits across Workers, Node.js, and browsers.',
    github: 'https://github.com/glossarist/glossarist-sparql',
    featured: true,
    category: 'Serve',
  },
  {
    name: 'glossarist-mcp',
    slug: 'glossarist-mcp',
    version: 'v0.3.2',
    description:
      'Model Context Protocol (MCP) server exposing authoritative terminology registers to AI agents. Runs locally over stdio against any built dataset or over Streamable HTTP inside glossarist-server with keyword/semantic search, lineage, citations, entity resolution, and grounded answers.',
    github: 'https://github.com/glossarist/glossarist-mcp',
    featured: true,
    category: 'Serve',
  },
  {
    name: 'glossarist-ruby',
    slug: 'glossarist-ruby',
    version: 'v2.14.20',
    description:
      'Ruby gem implementing the Glossarist concept model. Read, write, validate, and manage terminology concepts with multi-language YAML serialization, GCR packages, dataset-aware sections, non-verbal entities, and TBX/SKOS/Turtle export with SHACL validation.',
    github: 'https://github.com/glossarist/glossarist-ruby',
    featured: true,
    category: 'Author',
  },
  {
    name: 'glossarist-js',
    slug: 'glossarist-js',
    version: 'v0.4.70',
    description:
      'JavaScript SDK for Glossarist GCR packages. Read, write, validate, and manage terminology concepts with bidirectional YAML serialization, cross-reference resolution, RDF emitters for concepts, datasets, groups, vocabularies, bibliographies, and provenance, SHACL validation, ISO 704 definition types, and the glossarist/term web-component subpath export.',
    github: 'https://github.com/glossarist/glossarist-js',
    featured: true,
    category: 'Author',
  },
  {
    name: 'glossarist-term',
    slug: 'glossarist-term',
    version: 'v0.0.0',
    description:
      'Embeddable <glossarist-term> terminology card web component. Drop one script tag on any webpage — no framework required — to render Shadow-DOM concept cards directly from any Glossarist Server API with light/dark theme support. Ships as the glossarist/term subpath export of the glossarist package (v0.4.70+), with an IIFE build in the standalone repo.',
    github: 'https://github.com/glossarist/glossarist-term',
    featured: true,
    category: 'Embed',
  },
  {
    name: 'glossarist-desktop',
    slug: 'desktop',
    version: 'v1.6.40',
    description:
      'Desktop viewer and editor for concept registries. Manage concepts, propose changes, and review change requests from a native app on Windows, macOS, and Linux.',
    github: 'https://github.com/glossarist/glossarist-desktop',
    featured: true,
    category: 'Author',
  },
]

export const premierProjects = projects.filter((p) => p.featured)

export const displayNames: Record<string, string> = {
  'glossarist-ruby': 'Glossarist Ruby',
  'glossarist-js': 'Glossarist JS',
  'glossarist-desktop': 'Desktop App',
  'concept-browser': 'Concept Browser',
  'glossarist-server': 'Glossarist Server',
  'glossarist-sparql': 'Glossarist SPARQL',
  'glossarist-mcp': 'Glossarist MCP',
  'glossarist-term': 'Glossarist Term',
}

export const softwareNavItems = [
  { text: 'Overview', link: '/docs/software/' },
  ...[...projects]
    .map((p) => ({
      text: displayNames[p.name] || p.name,
      link: p.docs || `/docs/software/${p.slug}`,
    }))
    .sort((a, b) => (a.text < b.text ? -1 : a.text > b.text ? 1 : 0)),
]
