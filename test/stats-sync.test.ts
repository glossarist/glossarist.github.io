import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * The homepage stats bar ships `src/data/stats.json`; the build derives the
 * same counts from the concept-model ontology into `public/data/stats.json`
 * (generate-ontology-schema.mjs writes both). The two must never drift: if
 * this fails, run `npm run build:data` and commit the regenerated
 * src/data/stats.json.
 */
describe('stats sync (concept-model SSOT drift guard)', () => {
  it('src/data/stats.json equals the build-derived public/data/stats.json', () => {
    const generatedPath = resolve(root, 'public/data/stats.json')
    expect(
      existsSync(generatedPath),
      'public/data/stats.json missing — run npm run build:data first',
    ).toBe(true)
    const generated = JSON.parse(readFileSync(generatedPath, 'utf-8'))
    const shipped = JSON.parse(readFileSync(resolve(root, 'src/data/stats.json'), 'utf-8'))
    expect(shipped).toEqual(generated)
  })

  it('derived counts are non-zero and carry the five homepage stats', () => {
    const shipped = JSON.parse(readFileSync(resolve(root, 'src/data/stats.json'), 'utf-8'))
    for (const key of ['classes', 'properties', 'shapes', 'relationships', 'designations']) {
      expect(shipped[key], `stats.${key}`).toBeGreaterThan(0)
    }
  })
})
