import type { APIRoute } from 'astro'
import { buildRegistersPayload, resolveRegisters, type RegisterSnapshots } from '@data/registers'
import snapshot from '@data/register-manifests.json'

/**
 * GET /registers.json — the public register catalog as JSON
 * (glossarist/glossarist.github.io#173). Described by
 * src/data/schemas/registers.schema.json, served at /schemas/registers.schema.json.
 */
export const GET: APIRoute = ({ site }) => {
  const payload = buildRegistersPayload(
    resolveRegisters(snapshot as RegisterSnapshots),
    site ?? undefined,
  )
  return new Response(JSON.stringify(payload, null, 2) + '\n', {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
