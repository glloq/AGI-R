import * as z from 'zod/mini';
import type { VariableValue } from '../content/terminals';

/**
 * Saved state of a room's programmable terminals (docs/47), apart from their engine (lot OP-1,
 * docs/61): a world snapshot is read and checked without downloading the terminals' engine.
 */
const finite = z.number();
export const terminalsStateSchema = z.strictObject({
  engines: z.record(z.string(), z.unknown()),
  powers: z.record(z.string(), z.boolean()),
  inbox: z.array(z.union([
    z.strictObject({ kind: z.literal('signal'), entity: z.string(), value: z.union([z.boolean(), finite]) }),
    z.strictObject({ kind: z.literal('message'), message: z.string(), source: z.string(), correlation: z.optional(z.int()) }),
  ])),
  /** Variables of scope « game » this room's terminals declare (the campaign shares them). */
  globals: z.optional(z.record(z.string(), z.union([z.boolean(), finite, z.string()]))),
});
export type TerminalsState = z.infer<typeof terminalsStateSchema>;

/** Variables of scope « game »: one map per game, shared by the rooms (Journey) or per world. */
export type GameVariables = Map<string, VariableValue>;
