import { toJSONSchema } from 'zod/mini';
import { roomDocumentSchema } from '../content/room';
import { routeSchema, ROUTE_LIMITS } from '../content/route-schema';

/**
 * Loaded on demand: JSON Schema generation is only needed when an editor asks for it. The room
 * checks only the id and profile of its routes (ADR 0130); their full schema is put in here.
 */
export function roomJsonSchema() {
  const schema = toJSONSchema(roomDocumentSchema, { io: 'input' }) as { properties?: Record<string, unknown> };
  if (schema.properties) schema.properties.routes = { type: 'array', maxItems: ROUTE_LIMITS.routes, items: toJSONSchema(routeSchema, { io: 'input' }) };
  return schema;
}
