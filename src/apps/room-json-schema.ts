import { toJSONSchema } from 'zod/mini';
import { roomDocumentSchema } from '../content/room';

/** Loaded on demand: JSON Schema generation is only needed when an editor asks for it. */
export function roomJsonSchema() {
  return toJSONSchema(roomDocumentSchema, { io: 'input' });
}
