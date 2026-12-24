import * as z from 'zod/mini';

/**
 * Particles of any object of a level (docs/175, ADR 0247): up to four jets, each with its place on
 * the object, its look and when it flows. Optional field, no schema version (docs/80). Drawn by
 * `rendering/particles.ts`, loaded only for a level that has some; a picture, never a clue nor a
 * collision.
 */
export const PARTICLE_KINDS = ['steam', 'smoke', 'dust', 'drops', 'bubbles', 'sparks', 'chips', 'confetti'] as const;
export type ParticleKind = typeof PARTICLE_KINDS[number];
export const PARTICLE_WAYS = ['up', 'down', 'front', 'back', 'left', 'right'] as const;
export type ParticleWay = typeof PARTICLE_WAYS[number];
/** `work`: while the machine or the mechanism runs. `signal`: while the object `on` is active. `clip`: only when an animation asks. Absent: always. */
export const PARTICLE_WHEN = ['work', 'signal', 'clip'] as const;
export type ParticleWhen = typeof PARTICLE_WHEN[number] | 'always';
export const PARTICLE_LIMITS = { jets: 4, amount: 40 } as const;

const num = (min: number, max: number) => z.number().check(z.gte(min), z.lte(max));
const share = num(-1, 1);
export const particleSchema = z.strictObject({
  kind: z.enum(PARTICLE_KINDS),
  /** Where it comes out, in fractions of the box of the object from its centre (0.5: a face); it turns with it. */
  at: z.tuple([share, share, share]),
  /** The side it goes to, in the frame of the object. Absent: up. */
  to: z.optional(z.enum(PARTICLE_WAYS)),
  /** How many are in the air at once. */
  amount: z.optional(z.int().check(z.gte(1), z.lte(PARTICLE_LIMITS.amount))),
  /** Diameter (m). */
  size: z.optional(num(0.005, 0.5)),
  /** Metres per second when it comes out. */
  speed: z.optional(num(0, 6)),
  /** Seconds in the air. */
  life: z.optional(num(0.2, 6)),
  /** 0: a straight jet; 1: to all sides. */
  spread: z.optional(num(0, 1)),
  /** Half width of where they come out (m). */
  area: z.optional(num(0, 3)),
  color: z.optional(z.string().check(z.regex(/^#[0-9a-f]{6}$/i))),
  when: z.optional(z.enum(PARTICLE_WHEN)),
  on: z.optional(z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/))),
  /** `work` of a machine that holds a piece: only over this part of its work (0 to 1). */
  during: z.optional(z.tuple([num(0, 1), num(0, 1)])),
});
export type ParticleJet = z.infer<typeof particleSchema>;
export const particlesSchema = z.array(particleSchema).check(z.maxLength(PARTICLE_LIMITS.jets));

/** The machines of the kit that let something out while they work (`machine-particles.ts` says what). */
export const PARTICLE_MACHINES = ['wash-tunnel', 'heat-tunnel', 'cool-tunnel', 'polish-tunnel', 'part-grinder', 'cube-press', 'part-drill', 'cube-saw', 'part-rounder', 'carton-opener', 'part-welder'] as const;

/** The text of a level that lets particles out (`rendering/visuals.ts`). */
export const PARTICLE_TEXT = new RegExp(`"particles":\\[\\{|"model":"(${PARTICLE_MACHINES.join('|')})"`);
