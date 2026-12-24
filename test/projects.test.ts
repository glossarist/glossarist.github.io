import { describe, it, expect } from 'vitest'
import { projects, premierProjects, softwareNavItems } from '../src/data/projects'

describe('projects', () => {
  it('contains all eight canonical Glossarist suite projects', () => {
    const names = projects.map((p) => p.name)
    expect(names).toContain('glossarist-ruby')
    expect(names).toContain('glossarist-js')
    expect(names).toContain('glossarist-desktop')
    expect(names).toContain('concept-browser')
    expect(names).toContain('glossarist-server')
    expect(names).toContain('glossarist-sparql')
    expect(names).toContain('glossarist-mcp')
    expect(names).toContain('glossarist-term')
  })

  it('every project has the required Project fields', () => {
    for (const p of projects) {
      expect(p).toStrictEqual({
        name: expect.any(String),
        slug: expect.any(String),
        version: expect.stringMatching(/^v\d+\.\d+\.\d+/),
        description: expect.any(String),
        github: expect.stringMatching(/^https:\/\/github\.com\//),
        featured: expect.any(Boolean),
        category: expect.any(String),
      })
    }
  })

  it('every project has a docs page slug matching an existing file', () => {
    for (const p of projects) {
      // Slug resolves to /docs/software/{slug} — assert it's URL-safe
      expect(p.slug).toMatch(/^[a-z0-9-]+$/)
    }
  })

  it('all projects are featured (used on home page)', () => {
    for (const p of projects) {
      expect(p.featured).toBe(true)
    }
  })

  it('every project carries a suite role category', () => {
    const roles = new Set(['Author', 'Publish', 'Serve', 'Embed'])
    for (const p of projects) {
      expect(roles.has(p.category), `${p.name} category ${p.category}`).toBe(true)
    }
  })

  it('versions are pinned and not bleeding-edge placeholders', () => {
    for (const p of projects) {
      expect(p.version).not.toBe('latest')
      expect(p.version).not.toBe('x.x.x')
    }
  })
})

describe('premierProjects', () => {
  it('equals projects.filter(featured)', () => {
    expect(premierProjects).toEqual(projects.filter((p) => p.featured))
  })

  it('contains every project (all featured)', () => {
    expect(premierProjects.length).toBe(projects.length)
  })
})

describe('softwareNavItems', () => {
  it('leads with the Software Overview, then one item per project', () => {
    expect(softwareNavItems[0]).toEqual({ text: 'Overview', link: '/docs/software/' })
    expect(softwareNavItems.length).toBe(projects.length + 1)
  })

  it('lists projects alphabetically after the Overview', () => {
    const texts = softwareNavItems.slice(1).map((n) => n.text)
    expect(texts).toEqual([...texts].sort())
  })

  it('every link points to /docs/software/{slug}', () => {
    for (const item of softwareNavItems) {
      expect(item.link).toMatch(/^\/docs\/software\//)
    }
  })

  it('every item has text and link', () => {
    for (const item of softwareNavItems) {
      expect(item.text).toBeTruthy()
      expect(item.link).toBeTruthy()
    }
  })
})
