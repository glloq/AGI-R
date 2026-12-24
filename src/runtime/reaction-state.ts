import * as z from 'zod/mini';

/**
 * What every world knows of the reactions, even in a level that has none: where they command an input
 * and how their state is saved. Their runner (`reactions.ts`) loads on demand (docs/153).
 */

/** Where a reaction commands an input of an object, in the world's outputs. */
export const commandSource = (key: string) => `~${key}`;
export const isCommandSource = (id: string) => id.startsWith('~');

const finite = z.number();
const threadSchema = z.strictObject({ id: z.int().check(z.gte(1)), pc: z.int().check(z.gte(0)), wait: finite, parent: z.int().check(z.gte(0)), pending: z.int().check(z.gte(0)) });
const instanceSchema = z.strictObject({
  pc: z.int().check(z.gte(0)), wait: finite, counters: z.array(finite), queued: z.boolean(),
  /** v35: threads started by actions that go together (the main thread is id 0), and how many the main one waits for. */
  threads: z.optional(z.array(threadSchema)),
  pending: z.optional(z.int().check(z.gte(0))),
  /** v35: clips this run started that end with it (« jusqu'à la fin de la réaction »). */
  owned: z.optional(z.array(z.string())),
});
export const reactionStateSchema = z.strictObject({
  started: z.boolean(),
  objectives: z.boolean(),
  last: z.record(z.string(), z.union([z.boolean(), finite, z.string()])),
  held: z.record(z.string(), finite),
  clocks: z.record(z.string(), finite),
  memories: z.record(z.string(), z.union([z.boolean(), finite])),
  commanded: z.record(z.string(), z.union([z.boolean(), finite])),
  pulses: z.record(z.string(), finite),
  messages: z.array(z.string()),
  done: z.array(z.string()),
  running: z.record(z.string(), instanceSchema),
  /** Lot ORCH-M: how many values were drawn, and the turn of each « Choisir à tour de rôle ». */
  draws: z.optional(z.int().check(z.gte(0))),
  turns: z.optional(z.record(z.string(), z.int().check(z.gte(0)))),
});
export type ReactionState = z.infer<typeof reactionStateSchema>;

