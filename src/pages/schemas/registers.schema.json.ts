import type { APIRoute } from 'astro'
import schema from '@data/schemas/registers.schema.json'

/**
 * GET /schemas/registers.schema.json — the JSON Schema for /registers.json,
 * served straight from the checked-in file so the catalog's `$schema` URL
 * resolves. No copy lives in public/: this endpoint is the only route.
 */
export const GET: APIRoute = () =>
  new Response(JSON.stringify(schema, null, 2) + '\n', {
    headers: { 'Content-Type': 'application/schema+json; charset=utf-8' },
  })
