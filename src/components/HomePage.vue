<script setup lang="ts">
import { ref } from 'vue'
import { premierProjects, displayNames } from '@data/projects'
import projectVersions from '@data/project-versions.json'
import HomeHeroSection from './home/HomeHeroSection.vue'
import HomeStatsSection from './home/HomeStatsSection.vue'

// Build-time SSOT (latest GitHub release per project); falls back to the
// static value in projects.ts when the API was unreachable at build time.
// Pre-release tooling (version 0.0.0, nothing on the registry yet) shows a
// plain "preview" badge instead of a misleading version number.
const versionFor = (slug: string) => {
  const v =
    projectVersions[slug as keyof typeof projectVersions]?.version ??
    premierProjects.find((p) => p.slug === slug)?.version
  return v === 'v0.0.0' ? 'preview' : v
}

const activeCodeTab = ref('yaml')

const suiteGroups = [
  { role: 'Author & Govern', slugs: ['desktop', 'glossarist-ruby', 'glossarist-js'] },
  { role: 'Publish for Humans', slugs: ['concept-browser'] },
  { role: 'Serve Live', slugs: ['glossarist-server', 'glossarist-sparql', 'glossarist-mcp'] },
  { role: 'Embed', slugs: ['glossarist-term'] },
].map((group) => ({
  role: group.role,
  projects: group.slugs
    .map((slug) => premierProjects.find((p) => p.slug === slug))
    .filter((p): p is NonNullable<typeof p> => Boolean(p)),
}))

// NOTE: ticker animation state moved to HomeHeroSection.vue.
// Stats data moved to HomeStatsSection.vue.
// Remaining sections stay inline pending further extraction (TODO 18).

const codePanels = {
  yaml: {
    title: 'YAML — Human-Readable Concept Data',
    desc: 'Write terminology concepts in structured YAML. Each file contains a ManagedConcept with all localizations, designations, and relationships.',
    link: '/model/schemas',
    linkText: 'Schema Reference',
    code: `<span class="c-comment"># concepts/3.1.1.1.yaml</span>
<span class="c-key">termid</span>: <span class="c-str">"3.1.1.1"</span>
<span class="c-key">status</span>: <span class="c-val">valid</span>

<span class="c-key">eng</span>:
  <span class="c-key">terms</span>:
    - <span class="c-key">type</span>: <span class="c-val">expression</span>
      <span class="c-key">designation</span>: <span class="c-str">"entity"</span>
      <span class="c-key">normative_status</span>: <span class="c-val">preferred</span>
  <span class="c-key">definition</span>:
    - <span class="c-key">content</span>: <span class="c-str">"A concrete or abstract thing"</span>

<span class="c-key">fra</span>:
  <span class="c-key">terms</span>:
    - <span class="c-key">designation</span>: <span class="c-str">"entité"</span>
  <span class="c-key">definition</span>:
    - <span class="c-key">content</span>: <span class="c-str">"chose concrète ou abstraite"</span>`,
  },
  js: {
    title: 'glossarist-js — Node.js SDK',
    desc: 'Read, write, validate, and manage GCR packages with bidirectional YAML serialization and streaming.',
    link: '/docs/software/glossarist-js',
    linkText: 'JS SDK Docs',
    code: `<span class="c-key">import</span> { loadGcr } <span class="c-key">from</span> <span class="c-str">'glossarist'</span>;

<span class="c-comment">// Read a GCR package (streaming)</span>
<span class="c-key">const</span> pkg = <span class="c-key">await</span> loadGcr(buf);

<span class="c-key">await</span> pkg.eachConcept((concept) =&gt; {
  console.log(concept.id, concept.primaryDesignation(<span class="c-str">'eng'</span>));
});

<span class="c-comment">// Write GCR package</span>
<span class="c-key">const</span> buf = <span class="c-key">await</span> createGcr([concept]);`,
  },
  ruby: {
    title: 'glossarist-ruby — Ruby Gem',
    desc: 'Full CRUD for concept management, multi-format serialization, TBX/SKOS/Turtle export.',
    link: '/docs/software/glossarist-ruby',
    linkText: 'Ruby Gem Docs',
    code: `<span class="c-key">require</span> <span class="c-str">'glossarist'</span>

collection = Glossarist::ManagedConceptCollection.new
collection.load_from_files(<span class="c-str">'./my-dataset/'</span>)

concept = collection.fetch_or_initialize(<span class="c-str">'3.1.1.1'</span>)
puts concept.localizations[<span class="c-str">'eng'</span>].definition

<span class="c-comment"># Export: GLOSS/SKOS Turtle via the transform, or the CLI</span>
turtle = Glossarist::Transforms::ConceptToGlossTransform.transform(concept)
<span class="c-comment"># glossarist export ./my-dataset --format tbx,jsonld -o dist/</span>`,
  },
  server: {
    title: 'glossarist-server — Deploy in Minutes',
    desc: 'Scaffold a vocabulary project, preview locally with zero Cloudflare account, or deploy REST, /docs, SPARQL, MCP, and Ask to Cloudflare Workers.',
    link: '/docs/software/glossarist-server',
    linkText: 'Server Deploy Guide',
    code: `<span class="c-comment"># 1. Scaffold &amp; build a concept-browser project</span>
npx @glossarist/concept-browser init --id my-vocab --base-path /vocab my-vocab
cd my-vocab &amp;&amp; npm install &amp;&amp; npx concept-browser build

<span class="c-comment"># 2. Try the full server locally (zero account)</span>
npm run try-local -- my-vocab/dist

<span class="c-comment"># 3. Or deploy live to Cloudflare Workers</span>
npm run provision -- --name my-vocab --mounts vocab --deploy`,
  },
  sparql: {
    title: 'glossarist-sparql — Embedded Query Engine',
    desc: 'Query the concept graph with a zero-dependency SPARQL 1.1 engine — in Node, Cloudflare Workers, or the browser.',
    link: '/docs/software/glossarist-sparql',
    linkText: 'SPARQL Engine Docs',
    code: `<span class="c-key">import</span> { QuadStore, readJsonldIntoStore, parseQuery, evaluate, iri } <span class="c-key">from</span> <span class="c-str">'glossarist-sparql'</span>;

<span class="c-key">const</span> store = <span class="c-key">new</span> QuadStore();
readJsonldIntoStore(myDatasetJsonLd, store, iri(<span class="c-str">'https://example.org/reg/vim-2012'</span>));

<span class="c-key">const</span> result = evaluate(store, parseQuery(<span class="c-str">'SELECT ?c ?l WHERE { ?c &lt;http://www.w3.org/2004/02/skos/core#prefLabel&gt; ?l FILTER(lang(?l) = "eng") } LIMIT 10'</span>), { deadlineMs: 4000 });`,
  },
  mcp: {
    title: 'glossarist-mcp — AI Agent Tools',
    desc: 'Give AI assistants authoritative answers: MCP over stdio for local datasets, or Streamable HTTP against a live server.',
    link: '/docs/software/glossarist-mcp',
    linkText: 'MCP Server Docs',
    code: `<span class="c-comment">// Any MCP client config (Claude Desktop, Claude Code, Cursor…)</span>
{
  <span class="c-str">"mcpServers"</span>: {
    <span class="c-str">"my-vocabulary"</span>: {
      <span class="c-str">"command"</span>: <span class="c-str">"npx"</span>,
      <span class="c-str">"args"</span>: [<span class="c-str">"-y"</span>, <span class="c-str">"glossarist-mcp"</span>, <span class="c-str">"./my-vocab/dist/data"</span>]
    }
    <span class="c-comment">// …or point at a live glossarist-server:</span>
    <span class="c-comment">// "oiml-vocab": { "type": "http",</span>
    <span class="c-comment">//   "url": "https://vocab.oimlsmart.org/mcp" }</span>
  }
}`,
  },
  browser: {
    title: 'concept-browser — Static Publisher',
    desc: 'Scaffold a vocabulary project, build the static site and RDF artifacts, and preview locally — zero code changes per dataset.',
    link: '/docs/software/concept-browser',
    linkText: 'Concept Browser Docs',
    code: `<span class="c-comment"># Scaffold, build, and preview</span>
npx @glossarist/concept-browser init --id my-vocab --base-path /vocab my-vocab
cd my-vocab &amp;&amp; npm install &amp;&amp; npx concept-browser build
npx concept-browser serve --dir dist --port 4321`,
  },
  term: {
    title: 'glossarist-term — Embeddable Card',
    desc: 'Drop one script tag and one element on any page to render a live concept card from any Glossarist Server — no framework required.',
    link: '/docs/software/glossarist-term',
    linkText: 'Component Docs',
    code: `&lt;script src="/assets/glossarist-term.iife.js"&gt;&lt;/script&gt;

&lt;glossarist-term
  base="https://vocab.oimlsmart.org"
  register="vim-2012"
  uuid="1.6"
  lang="eng"&gt;
&lt;/glossarist-term&gt;`,
  },
}
</script>

<template>
  <div class="home">
    <HomeHeroSection />

    <HomeStatsSection />
    <!-- ════════════════════════════════════════════════════
        PIPELINE
        ════════════════════════════════════════════════════ -->
    <section class="hp-section">
      <div class="hp-container">
        <div class="g-section-label">
          <span class="g-label-num">01</span>
          <span class="g-label-text">How It Works</span>
        </div>
        <h2 class="hp-section-title">From concept to <em>publication</em>.</h2>
        <p class="g-lede" style="margin-bottom: 3rem">
          A structured pipeline that takes you from domain modeling to multilingual terminology
          publication.
        </p>

        <div class="hp-pipeline">
          <div class="hp-pipe-step">
            <span class="hp-pipe-num">01</span>
            <h4>Model</h4>
            <p>
              Define your concept system using the rich Glossarist domain model — entity types,
              typed relationships, validation shapes.
            </p>
            <a href="/model/" class="hp-pipe-link">Concept Model →</a>
          </div>
          <div class="hp-pipe-arrow">→</div>
          <div class="hp-pipe-step">
            <span class="hp-pipe-num">02</span>
            <h4>Author</h4>
            <p>
              Write terminology concepts in human-readable YAML. ManagedConcept, LocalizedConcept,
              designations, sources.
            </p>
            <a href="/model/schemas" class="hp-pipe-link">YAML Schemas →</a>
          </div>
          <div class="hp-pipe-arrow">→</div>
          <div class="hp-pipe-step">
            <span class="hp-pipe-num">03</span>
            <h4>Process</h4>
            <p>Read, validate, transform, and export using the Ruby gem or JavaScript SDK.</p>
            <a href="/docs/software/glossarist-js" class="hp-pipe-link">JS SDK →</a>
          </div>
          <div class="hp-pipe-arrow">→</div>
          <div class="hp-pipe-step">
            <span class="hp-pipe-num">04</span>
            <h4>Publish &amp; Serve</h4>
            <p>
              Publish statically with Concept Browser or serve dynamically with Glossarist Server
              (REST, /docs, SPARQL, MCP, Ask).
            </p>
            <div style="display: flex; gap: 0.75rem; flex-wrap: wrap">
              <a href="/docs/software/concept-browser" class="hp-pipe-link">Browser →</a>
              <a href="/docs/software/glossarist-server" class="hp-pipe-link">Server →</a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ════════════════════════════════════════════════════
        SOFTWARE
        ════════════════════════════════════════════════════ -->
    <section class="hp-section hp-section-alt">
      <div class="hp-container">
        <div class="g-section-label">
          <span class="g-label-num">02</span>
          <span class="g-label-text">Software Ecosystem</span>
        </div>
        <h2 class="hp-section-title">One suite, every <em>surface</em>.</h2>
        <p class="g-lede" style="margin-bottom: 3rem">
          Eight products, four roles — author and govern, publish for humans, serve live at the
          edge, or embed in your own code and pages.
        </p>

        <div class="hp-suite-groups">
          <div v-for="group in suiteGroups" :key="group.role" class="hp-suite-group">
            <h3 class="hp-suite-role">{{ group.role }}</h3>
            <div class="hp-suite-cards">
              <a
                v-for="p in group.projects"
                :key="p.slug"
                :href="'/docs/software/' + p.slug"
                class="g-card hp-sw-card"
              >
                <div class="g-card-accent"></div>
                <div class="hp-sw-header">
                  <h3>{{ displayNames[p.name] || p.name }}</h3>
                  <span class="hp-sw-version">{{ versionFor(p.slug) }}</span>
                </div>
                <p>{{ p.description }}</p>
                <div class="hp-sw-footer">
                  <span class="g-tag">{{ p.category }}</span>
                  <span class="hp-sw-github">Read Docs →</span>
                </div>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ════════════════════════════════════════════════════
        CODE SHOWCASE
        ════════════════════════════════════════════════════ -->
    <section class="hp-section">
      <div class="hp-container">
        <div class="g-section-label">
          <span class="g-label-num">03</span>
          <span class="g-label-text">Developer Experience</span>
        </div>
        <h2 class="hp-section-title">Structured data, <em>any surface</em>.</h2>
        <p class="g-lede" style="margin-bottom: 3rem">
          Author in YAML, process with Ruby or JavaScript, publish with Concept Browser, serve with
          Glossarist Server, query with SPARQL, connect AI agents with MCP, and embed live cards
          with Glossarist Term.
        </p>

        <div class="hp-code-showcase">
          <div class="hp-code-tabs">
            <button
              v-for="(panel, key) in codePanels"
              :key="key"
              class="hp-code-tab"
              :class="{ active: activeCodeTab === key }"
              @click="activeCodeTab = key"
            >
              {{ panel.title.split('—')[0].trim() }}
            </button>
          </div>

          <div class="hp-code-panel" v-if="activeCodeTab === 'yaml'">
            <div class="hp-code-desc">
              <h4>{{ codePanels.yaml.title }}</h4>
              <p>{{ codePanels.yaml.desc }}</p>
              <a :href="codePanels.yaml.link" class="g-cta">{{ codePanels.yaml.linkText }} →</a>
            </div>
            <pre class="hp-code-block" v-html="codePanels.yaml.code"></pre>
          </div>
          <div class="hp-code-panel" v-else-if="activeCodeTab === 'js'">
            <div class="hp-code-desc">
              <h4>{{ codePanels.js.title }}</h4>
              <p>{{ codePanels.js.desc }}</p>
              <a :href="codePanels.js.link" class="g-cta">{{ codePanels.js.linkText }} →</a>
            </div>
            <pre class="hp-code-block" v-html="codePanels.js.code"></pre>
          </div>
          <div class="hp-code-panel" v-else-if="activeCodeTab === 'ruby'">
            <div class="hp-code-desc">
              <h4>{{ codePanels.ruby.title }}</h4>
              <p>{{ codePanels.ruby.desc }}</p>
              <a :href="codePanels.ruby.link" class="g-cta">{{ codePanels.ruby.linkText }} →</a>
            </div>
            <pre class="hp-code-block" v-html="codePanels.ruby.code"></pre>
          </div>
          <div class="hp-code-panel" v-else-if="activeCodeTab === 'server'">
            <div class="hp-code-desc">
              <h4>{{ codePanels.server.title }}</h4>
              <p>{{ codePanels.server.desc }}</p>
              <a :href="codePanels.server.link" class="g-cta">{{ codePanels.server.linkText }} →</a>
            </div>
            <pre class="hp-code-block" v-html="codePanels.server.code"></pre>
          </div>
          <div class="hp-code-panel" v-else-if="activeCodeTab === 'sparql'">
            <div class="hp-code-desc">
              <h4>{{ codePanels.sparql.title }}</h4>
              <p>{{ codePanels.sparql.desc }}</p>
              <a :href="codePanels.sparql.link" class="g-cta">{{ codePanels.sparql.linkText }} →</a>
            </div>
            <pre class="hp-code-block" v-html="codePanels.sparql.code"></pre>
          </div>
          <div class="hp-code-panel" v-else-if="activeCodeTab === 'mcp'">
            <div class="hp-code-desc">
              <h4>{{ codePanels.mcp.title }}</h4>
              <p>{{ codePanels.mcp.desc }}</p>
              <a :href="codePanels.mcp.link" class="g-cta">{{ codePanels.mcp.linkText }} →</a>
            </div>
            <pre class="hp-code-block" v-html="codePanels.mcp.code"></pre>
          </div>
          <div class="hp-code-panel" v-else-if="activeCodeTab === 'browser'">
            <div class="hp-code-desc">
              <h4>{{ codePanels.browser.title }}</h4>
              <p>{{ codePanels.browser.desc }}</p>
              <a :href="codePanels.browser.link" class="g-cta"
                >{{ codePanels.browser.linkText }} →</a
              >
            </div>
            <pre class="hp-code-block" v-html="codePanels.browser.code"></pre>
          </div>
          <div class="hp-code-panel" v-else-if="activeCodeTab === 'term'">
            <div class="hp-code-desc">
              <h4>{{ codePanels.term.title }}</h4>
              <p>{{ codePanels.term.desc }}</p>
              <a :href="codePanels.term.link" class="g-cta">{{ codePanels.term.linkText }} →</a>
            </div>
            <pre class="hp-code-block" v-html="codePanels.term.code"></pre>
          </div>
        </div>
      </div>
    </section>

    <!-- ════════════════════════════════════════════════════
        STANDARDS
        ════════════════════════════════════════════════════ -->
    <section class="hp-section hp-section-alt">
      <div class="hp-container">
        <div class="g-section-label">
          <span class="g-label-num">04</span>
          <span class="g-label-text">Standards Aligned</span>
        </div>
        <h2 class="hp-section-title">Built on <em>international standards</em>.</h2>
        <p class="g-lede" style="margin-bottom: 3rem">
          Every entity in the Glossarist model maps to established terminology and knowledge
          organization standards.
        </p>

        <div class="g-card-grid g-card-grid-3">
          <a href="/reference/standards/iso-10241-1" class="g-card">
            <div class="g-card-accent"></div>
            <span class="hp-std-num">ISO 10241-1</span>
            <p>Terminology entries in standardized vocabularies</p>
          </a>
          <a href="/reference/standards/iso-704" class="g-card">
            <div class="g-card-accent"></div>
            <span class="hp-std-num">ISO 704</span>
            <p>Principles and methods for terminology work</p>
          </a>
          <a href="/reference/standards/iso-30042" class="g-card">
            <div class="g-card-accent"></div>
            <span class="hp-std-num">ISO 30042</span>
            <p>TBX terminology markup framework</p>
          </a>
          <a href="/reference/standards/iso-12620" class="g-card">
            <div class="g-card-accent"></div>
            <span class="hp-std-num">ISO 12620</span>
            <p>Data category registry for terminology</p>
          </a>
          <a href="/reference/standards/iso-25964" class="g-card">
            <div class="g-card-accent"></div>
            <span class="hp-std-num">ISO 25964</span>
            <p>Thesaurus interoperability with SKOS</p>
          </a>
        </div>
      </div>
    </section>

    <!-- ════════════════════════════════════════════════════
        ADOPTERS
        ════════════════════════════════════════════════════ -->
    <section class="hp-section">
      <div class="hp-container">
        <div class="g-section-label">
          <span class="g-label-num">05</span>
          <span class="g-label-text">In Production</span>
        </div>
        <h2 class="hp-section-title">Trusted by <em>standards bodies</em>.</h2>
        <p class="g-lede" style="margin-bottom: 3rem">
          Glossarist powers multilingual terminology registries for international standards
          organizations. <a href="/use-cases/" class="hp-inline-link">Read the use cases →</a>
        </p>

        <div class="g-card-grid g-card-grid-2">
          <a
            href="https://isotc211.geolexica.org/"
            target="_blank"
            rel="noopener"
            class="g-card hp-user-card"
          >
            <div class="g-card-accent"></div>
            <div class="hp-user-logo"><img src="/images/iso-red.svg" alt="ISO" /></div>
            <div>
              <strong>ISO/TC 211 Geolexica</strong>
              <p>1,507 concepts · 15 languages — Geographic information terminology</p>
            </div>
          </a>
          <a
            href="https://isotc204.geolexica.org/"
            target="_blank"
            rel="noopener"
            class="g-card hp-user-card"
          >
            <div class="g-card-accent"></div>
            <div class="hp-user-logo"><img src="/images/iso-red.svg" alt="ISO" /></div>
            <div>
              <strong>ISO/TC 204 Geolexica</strong>
              <p>Intelligent transport systems terminology registry</p>
            </div>
          </a>
          <a
            href="https://osgeo.geolexica.org/"
            target="_blank"
            rel="noopener"
            class="g-card hp-user-card"
          >
            <div class="g-card-accent"></div>
            <div class="hp-user-logo osgeo-wrap">
              <img src="/images/osgeo-logo.svg" alt="OSGeo" />
            </div>
            <div>
              <strong>OSGeo Geolexica</strong>
              <p>444 concepts — Open Source Geospatial Foundation terminology</p>
            </div>
          </a>
          <a
            href="https://vocab.oimlsmart.org/"
            target="_blank"
            rel="noopener"
            class="g-card hp-user-card"
          >
            <div class="g-card-accent"></div>
            <div class="hp-user-logo">
              <img src="/images/oiml-logo-light.svg" alt="OIML" class="block dark:hidden" />
              <img src="/images/oiml-logo-dark.svg" alt="OIML" class="hidden dark:block" />
            </div>
            <div>
              <strong>OIML Vocabularies</strong>
              <p>
                VIM &amp; VIML across all editions (1968–2022) — browser, REST, SPARQL, MCP, and Ask
              </p>
            </div>
          </a>
          <a
            href="https://www.glossarist.org/iala-vocab/"
            target="_blank"
            rel="noopener"
            class="g-card hp-user-card"
          >
            <div class="g-card-accent"></div>
            <div class="hp-user-logo">
              <img src="/images/iala-logo-light.svg" alt="IALA" class="block dark:hidden" />
              <img src="/images/iala-logo-dark.svg" alt="IALA" class="hidden dark:block" />
            </div>
            <div>
              <strong>IALA Vocabulary</strong>
              <p>International Association of Marine Aids to Navigation</p>
            </div>
          </a>
        </div>
      </div>
    </section>

    <!-- ════════════════════════════════════════════════════
        CTA
        ════════════════════════════════════════════════════ -->
    <section class="hp-cta-section">
      <div class="hp-cta-inner">
        <h2 class="hp-cta-title">Start building your<br /><em>concept system</em>.</h2>
        <div class="hp-cta-actions">
          <a href="/docs/adopt/quickstart" class="g-cta">5-Minute Quickstart →</a>
          <a href="/docs/software/glossarist-server" class="g-cta g-cta-light">Deploy a Server</a>
          <a href="/docs/software/" class="g-cta g-cta-light">Explore All Tools</a>
          <a href="/docs/software/desktop" class="g-cta g-cta-light">Desktop App</a>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.home {
  font-family: var(--g-font-base);
}
.home :is(h1, h2, h3, h4) {
  font-family: var(--g-font-display);
  letter-spacing: -0.02em;
  border: none;
  margin: 0;
  padding: 0;
}
.home em {
  font-family: 'EB Garamond', Georgia, serif;
  font-style: italic;
  font-weight: 500;
  color: var(--g-teal-text);
}
.home p {
  margin: 0;
}

.hp-container {
  max-width: 1120px;
  margin: 0 auto;
  padding: 5rem 1.5rem;
}

/* The hero, language ticker and stats bar live in HomeHeroSection.vue /
   HomeStatsSection.vue with their own scoped styles. Their CSS must NOT
   stay here: a child component's ROOT element carries the parent's scope
   attribute, so orphaned rules like `.hp-stats { background: navy }` still
   hit the child root while the matching text rules never do — leaving
   dark text on a dark background (measured 1.1:1–1.5:1). */

/* ─── Sections ─── */
.hp-section {
  background: var(--g-bg);
}
.hp-section-alt {
  background: var(--g-bg-soft);
  border-top: 1px solid var(--g-divider);
  border-bottom: 1px solid var(--g-divider);
}
.hp-section-title {
  font-size: clamp(1.75rem, 4vw, 2.75rem) !important;
  font-weight: 700;
  line-height: 1.1;
  margin: 0 0 1.5rem !important;
  color: var(--g-text-1);
}
.hp-inline-link {
  color: var(--g-brand);
  font-weight: 600;
  text-decoration: none;
}
.hp-inline-link:hover {
  text-decoration: underline;
}

/* ─── Pipeline ─── */
.hp-pipeline {
  display: flex;
  align-items: stretch;
  gap: 0.75rem;
}
.hp-pipe-step {
  flex: 1;
  padding: 1.75rem;
  border-radius: 12px;
  background: var(--g-bg-soft);
  border: 1px solid var(--g-divider);
  transition: all 0.25s ease;
}
.hp-section .hp-pipe-step {
  background: var(--g-bg);
  border-color: var(--g-divider);
}
.hp-pipe-step:hover {
  border-color: var(--g-teal);
  transform: translateY(-3px);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.06);
}
.hp-pipe-num {
  font-family: var(--g-font-display);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.15em;
  color: var(--g-teal-text);
}
.hp-pipe-step h4 {
  font-size: 1.125rem;
  font-weight: 600;
  margin: 0.5rem 0 0.6rem !important;
  color: var(--g-text-1);
}
.hp-pipe-step p {
  font-size: 0.875rem;
  line-height: 1.6;
  color: var(--g-text-2);
  margin: 0 0 0.75rem;
}
.hp-pipe-link {
  font-size: 0.8125rem;
  font-weight: 600;
  font-family: var(--g-font-display);
  color: var(--g-brand);
  text-decoration: none;
}
.hp-pipe-link:hover {
  text-decoration: underline;
}
.hp-pipe-arrow {
  display: flex;
  align-items: center;
  font-size: 1.25rem;
  color: var(--g-text-3);
}

/* ─── Software cards ─── */
.hp-sw-card {
  padding: 1.75rem;
  min-width: 0;
}
.hp-sw-card p {
  overflow-wrap: anywhere;
}
.hp-sw-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 0.6rem;
}
.hp-sw-header h3 {
  font-size: 1.125rem !important;
  font-weight: 600;
  color: var(--g-text-1);
}
.hp-sw-version {
  font-family: var(--g-font-mono);
  font-size: 0.75rem;
  color: var(--g-text-3);
}
.hp-sw-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid var(--g-divider);
}
.hp-sw-github {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--g-text-3);
  font-family: var(--g-font-display);
}

/* ─── Suite groups ─── */
.hp-suite-groups {
  display: flex;
  flex-direction: column;
  gap: 2.5rem;
}
.hp-suite-role {
  font-size: 0.75rem !important;
  font-weight: 700;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--g-teal-text);
  margin: 0 0 1rem !important;
}
.hp-suite-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.25rem;
}

/* ─── Code showcase ─── */
.hp-code-showcase {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--g-divider);
  background: var(--g-bg-soft);
}
.hp-code-tabs {
  display: flex;
  flex-wrap: wrap;
  border-bottom: 1px solid var(--g-divider);
  background: var(--g-bg);
}
.hp-code-tab {
  padding: 0.875rem 1.25rem;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  cursor: pointer;
  font-family: var(--g-font-display);
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--g-text-3);
  transition: all 0.15s;
}
.hp-code-tab:hover {
  color: var(--g-text-1);
}
.hp-code-tab.active {
  color: var(--g-brand);
  border-bottom-color: var(--g-brand);
}
.hp-code-panel {
  display: grid;
  grid-template-columns: 1fr 1.5fr;
  gap: 0;
}
.hp-code-desc {
  padding: 1.75rem;
  border-right: 1px solid var(--g-divider);
}
.hp-code-desc h4 {
  font-size: 1rem !important;
  font-weight: 600;
  margin: 0 0 0.5rem !important;
  color: var(--g-text-1);
}
.hp-code-desc p {
  font-size: 0.875rem;
  line-height: 1.6;
  color: var(--g-text-2);
  margin: 0 0 1rem;
}
.hp-code-block {
  margin: 0;
  padding: 1.75rem;
  font-family: var(--g-font-mono);
  font-size: 0.8125rem;
  line-height: 1.7;
  overflow-x: auto;
  background: var(--g-bg);
}
/* Syntax palette sized for AA in both themes: the old teal/blue values
     measured 2.46-3.54:1 on their code-block backgrounds. */
.hp-code-block :deep(.c-key) {
  color: var(--g-code-key);
  font-weight: 600;
}
.hp-code-block :deep(.c-str) {
  color: var(--g-code-str);
}
.hp-code-block :deep(.c-val) {
  color: var(--g-code-val);
}
.hp-code-block :deep(.c-comment) {
  color: var(--g-text-3);
  font-style: italic;
}

.hp-format-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
  padding: 1.75rem;
}
.hp-format {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 1rem;
  border-radius: 8px;
  background: var(--g-bg);
  border: 1px solid var(--g-divider);
}
.hp-format code {
  font-family: var(--g-font-mono);
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--g-teal);
}
.hp-format span {
  font-size: 0.75rem;
  color: var(--g-text-3);
}

/* ─── Standards ─── */
.hp-std-num {
  font-family: var(--g-font-display);
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--g-teal-text);
  margin-bottom: 0.4rem;
  display: block;
}

/* ─── User cards ─── */
.hp-user-card {
  display: grid !important;
  grid-template-columns: auto 1fr;
  gap: 1.25rem;
  align-items: center;
}
.hp-user-logo {
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: #fff;
  border: 1px solid var(--g-divider);
  flex-shrink: 0;
}
.hp-user-logo img {
  max-width: 80%;
  max-height: 80%;
}
.hp-user-card strong {
  display: block;
  font-family: var(--g-font-display);
  font-size: 1rem;
  font-weight: 600;
  color: var(--g-text-1);
  margin-bottom: 0.25rem;
}
.hp-user-card p {
  font-size: 0.875rem;
  color: var(--g-text-2);
}
.osgeo-wrap {
  background: #1a1a2e;
}

/* ─── CTA ─── */
.hp-cta-section {
  background:
    radial-gradient(ellipse at 80% 20%, rgba(63, 182, 176, 0.08), transparent 50%),
    radial-gradient(ellipse at 10% 80%, rgba(69, 99, 153, 0.1), transparent 50%),
    linear-gradient(180deg, #1a2640 0%, #231a2f 100%);
  color: #e8eef5;
}
.hp-cta-inner {
  max-width: 800px;
  margin: 0 auto;
  padding: 6rem 1.5rem;
  text-align: center;
}
.hp-cta-title {
  font-size: clamp(2rem, 4vw, 3rem) !important;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.03em;
  color: #f0f5f8;
  margin: 0 0 2.5rem !important;
}
/* This section sits on its own dark gradient — the accent `em` keeps the
   bright teal here (4.9:1 on navy) instead of the light-mode deep variant. */
.hp-cta-title em {
  color: var(--g-teal);
}
.hp-cta-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.75rem;
}

/* ─── Responsive ─── */
@media (max-width: 900px) {
  .hp-pipeline {
    flex-direction: column;
  }
  .hp-pipe-arrow {
    transform: rotate(90deg);
    justify-content: center;
    padding: 0.25rem 0;
  }
  .hp-suite-cards {
    grid-template-columns: 1fr;
  }
  .hp-code-panel {
    grid-template-columns: 1fr;
  }
  .hp-code-desc {
    border-right: none;
    border-bottom: 1px solid var(--g-divider);
  }
}
@media (max-width: 640px) {
  .hp-container {
    padding: 3.5rem 1.25rem;
  }
  .hp-format-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .hp-code-tab {
    padding: 0.625rem 0.875rem;
    font-size: 0.75rem;
  }
}
</style>
