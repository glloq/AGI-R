import { particlesSchema } from './particles';
import { grainZoneSchema } from './material-grain';
import * as z from 'zod/mini';
import { kitJoints } from './kit-joint-list';
import { jointShare, jointTitle } from './kit-joints';
import { positionAt, type Positions } from './positions';

/**
 * Imported 3D models (lot P3, docs/37-modeles-importes.md): a GLB made in Blender plus its
 * manifest. The manifest is pure data, validated at every frontier (import, storage, export);
 * it never contains code. The GLB only ever changes what is drawn: collisions, interaction and
 * signals stay in the room JSON, so a missing or refused model leaves the room playable.
 */

/** Stable id of an imported model: `mdl-` and 16 hex digits (SHA-256 of the first import). */
export const MODEL_ID = /^mdl-[0-9a-f]{16}$/;

/** Budgets of one imported model: generous next to the kit, still bounded for old PCs (docs/03). */
export const MODEL_LIMITS = {
  bytes: 25 * 1024 * 1024,
  triangles: 8000,
  /** Meshes (draw calls) of one model. */
  meshes: 24,
  texture: 2048,
  bones: 64,
  /** Every joint of CLERK, the most jointed object of the kit (21), and a few more. */
  parts: 24,
  clips: 8,
  /** Longest clip, in seconds. */
  clipSeconds: 30,
  colliders: 12,
  /** Models kept in the browser. */
  stored: 32,
  /** Largest side and smallest side of a model at rest, in metres. */
  maxSize: 10,
  minSize: 0.01,
} as const;

const num = (min: number, max: number) => z.number().check(z.gte(min), z.lte(max));
const text = (min: number, max: number) => z.string().check(z.minLength(min), z.maxLength(max));
const axis = z.enum(['x', 'y', 'z']);
/** Node or clip names as GLTFLoader gives them (sanitised, no path characters). */
const nodeName = z.string().check(z.minLength(1), z.maxLength(64), z.regex(/^[^\u0000-\u001f\u007f]+$/));
const partId = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,31}$/));
/** Positions by step of a part or clip moved by a number (`content/positions.ts`), shared with Meshs assets. */
export const positionsSchema = z.union([
  z.strictObject({ start: num(-100000, 100000), step: num(-100000, 100000) }),
  z.strictObject({ table: z.array(num(-100000, 100000)).check(z.minLength(1), z.maxLength(32)) }),
]);

/**
 * How the model is used when added from the catalogue: a mechanism of the engine whose visual is
 * the model (the whole model moves, turns or lights up), or `articulated` (P3b): parts and clips
 * of the model follow two inputs, a yes/no `in` and a number `value`.
 */
export const modelRoles = ['decor', 'item', 'switch', 'door', 'slider', 'lever', 'crank', 'articulated'] as const;
export type ModelRole = typeof modelRoles[number];
export const modelRoleLabels: Record<ModelRole, string> = {
  decor: 'Décor fixe', item: 'Objet à saisir', switch: 'Interrupteur (s’allume)', door: 'Porte qui monte',
  slider: 'Coulisse', lever: 'Levier', crank: 'Manivelle', articulated: 'Modèle articulé (pièces et animations)',
};

/**
 * A moving part (P3b): node `node` turns around (`turn`, degrees) or slides along (`slide`,
 * metres) its own local `axis` by `travel`. With input `in` it goes to the full travel while the
 * yes/no input is on, over `seconds`; with input `value` the number received picks a share of
 * the travel by `positions` (percent, 0 % then 100 % per step by default).
 */
export const modelPartSchema = z.strictObject({
  id: partId,
  node: nodeName,
  kind: z.enum(['turn', 'slide']),
  axis,
  travel: num(-3600, 3600),
  /**
   * Liaisons (lot AR-1, docs/105): the angle (°) or offset (m) the node rests at, as the author
   * reads it (Animer shows `min` to `min + travel`). Display only: the node's rest already holds it.
   */
  min: z.optional(num(-3600, 3600)),
  /** The share of its travel it stands at when no number moves it, and the pose the file holds (lot CLERK-3). Absent: 0. */
  rest: z.optional(num(0, 1)),
  input: z.enum(['in', 'value']),
  seconds: z._default(num(0, 10), 0.4),
  positions: z.optional(positionsSchema),
});
export type ModelPart = z.infer<typeof modelPartSchema>;

/**
 * An animation clip of the GLB (P3c). Its time is always derived from the simulation (never a
 * free clock): `in` plays forward while the yes/no input is on and back while it is off; `value`
 * goes to the share of the clip the number picks (percent by `positions`); `loop` repeats while
 * the input is on and stops where it is.
 */
export const modelClipSchema = z.strictObject({
  id: partId,
  name: nodeName,
  input: z.enum(['in', 'value', 'loop']),
  positions: z.optional(positionsSchema),
});
export type ModelClip = z.infer<typeof modelClipSchema>;

const fraction = num(0, 1);
export const modelManifestSchema = z.strictObject({
  version: z.literal(1),
  grainZones: z.optional(z.record(grainZoneSchema, z.string().check(z.maxLength(40)))),
  label: text(1, 40),
  /** Bounds of the visible meshes at rest (metres) and their centre in the model's space. */
  size: z.tuple([num(MODEL_LIMITS.minSize, MODEL_LIMITS.maxSize), num(MODEL_LIMITS.minSize, MODEL_LIMITS.maxSize), num(MODEL_LIMITS.minSize, MODEL_LIMITS.maxSize)]),
  center: z.tuple([num(-100, 100), num(-100, 100), num(-100, 100)]),
  role: z._default(z.enum(modelRoles), 'decor'),
  /** Collides as its box (true) or lets the robot through (false). Items are never solid. */
  solid: z._default(z.boolean(), true),
  /** Turning axis of a lever or crank (the whole model turns around its box centre). */
  axis: z._default(axis, 'x'),
  /** `COL_` boxes of the model, as fractions of its box (static decor only). */
  colliders: z._default(z.array(z.strictObject({ min: z.tuple([fraction, fraction, fraction]), max: z.tuple([fraction, fraction, fraction]) })).check(z.maxLength(MODEL_LIMITS.colliders)), []),
  parts: z._default(z.array(modelPartSchema).check(z.maxLength(MODEL_LIMITS.parts)), []),
  clips: z._default(z.array(modelClipSchema).check(z.maxLength(MODEL_LIMITS.clips)), []),
  /** What comes out of it, given to each object placed (docs/175). */
  particles: z.optional(particlesSchema),
}).check(z.superRefine((manifest, context) => {
  for (const [key, list] of [['parts', manifest.parts], ['clips', manifest.clips]] as const) {
    const ids = list.map(item => item.id);
    if (new Set(ids).size !== ids.length) context.addIssue({ code: 'custom', path: [key], message: 'Identifiants de pièces ou de clips en double.' });
  }
  const nodes = manifest.parts.map(part => part.node);
  if (new Set(nodes).size !== nodes.length) context.addIssue({ code: 'custom', path: ['parts'], message: 'Un nœud ne peut être qu’une seule pièce mobile.' });
  manifest.parts.forEach((part, index) => {
    if (part.kind === 'slide' && Math.abs(part.travel) > 10) {
      context.addIssue({ code: 'custom', path: ['parts', index, 'travel'], message: 'Une coulisse se déplace de 10 m au plus.' });
    }
  });
  manifest.colliders.forEach(({ min, max }, index) => {
    if (min.some((value, k) => value >= max[k]!)) context.addIssue({ code: 'custom', path: ['colliders', index], message: 'Boîte de collision vide.' });
  });
  if ((manifest.parts.length || manifest.clips.length) && manifest.role !== 'articulated') {
    context.addIssue({ code: 'custom', path: ['role'], message: 'Des pièces mobiles ou des clips demandent le rôle « Modèle articulé ».' });
  }
}));
export type ModelManifest = z.infer<typeof modelManifestSchema>;
export type ModelManifestInput = z.input<typeof modelManifestSchema>;

/** Node name prefixes of the Blender convention (docs/05): roles read from names when extras are absent. */
export type NodeRole = 'mesh' | 'collider' | 'pivot' | 'slide' | 'ignored';
export function nodeRole(name: string, extras: Record<string, unknown> = {}): NodeRole {
  const role = extras.agirRole;
  if (role === 'collider' || role === 'pivot' || role === 'slide' || role === 'mesh') return role;
  if (/^COL_/i.test(name)) return 'collider';
  if (/^PIVOT_/i.test(name)) return 'pivot';
  if (/^SLIDE_/i.test(name)) return 'slide';
  // Not supported yet: never silently treated as visible geometry (reported to the author).
  if (/^(INT|SOCKET|ANCHOR|LOD[1-9])_/i.test(name)) return 'ignored';
  return 'mesh';
}

/** A part id from a node name: `PIVOT_Couvercle.001` → `couvercle-001`. */
export function partIdOf(name: string, taken: ReadonlySet<string> = new Set()) {
  const base = name.replace(/^(PIVOT|SLIDE)_/i, '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^(?=[0-9])/, 'p-').slice(0, 28) || 'piece';
  let id = base;
  for (let serial = 2; taken.has(id); serial++) id = `${base}-${serial}`;
  return id;
}

type Signal = boolean | number | undefined;
const DEFAULT_SHARE: Positions = { start: 0, step: 100 };

/**
 * Share of the travel a part is asked to reach (0 at rest, 1 at full travel) for the values on
 * its inputs. Slides stay between their two ends; turns may go round (a needle, a wheel).
 */
export function partTarget(part: Pick<ModelPart, 'kind' | 'input' | 'positions' | 'rest'>, input: Signal, value: Signal) {
  if (part.input === 'in') return input === true ? 1 : 0;
  if (typeof value !== 'number') return part.rest ?? 0;
  const share = positionAt(part.positions ?? DEFAULT_SHARE, value) / 100;
  return part.kind === 'slide' ? Math.min(1, Math.max(0, share)) : share;
}

/** Share of a clip asked by its `value` input (0..1), or the on/off target of `in` and `loop`. */
export function clipTarget(clip: Pick<ModelClip, 'input' | 'positions'>, input: Signal, value: Signal) {
  if (clip.input !== 'value') return input === true ? 1 : 0;
  if (typeof value !== 'number') return 0;
  return Math.min(1, Math.max(0, positionAt(clip.positions ?? DEFAULT_SHARE, value) / 100));
}

/**
 * Deterministic easing toward a target: given where the motion started (`from`, at `since`
 * seconds of simulation) and its duration, the share reached at `now`. Smoothstep, no clock.
 */
export function eased(from: number, to: number, since: number, now: number, seconds: number) {
  if (seconds <= 0 || now >= since + seconds) return to;
  const t = Math.max(0, (now - since) / seconds);
  return from + (to - from) * t * t * (3 - 2 * t);
}

/** Readable label from a file name, like textures. */
/** A part or a clip of a model, as « Pièce articulée » of the atelier Animer names it. */
export interface ModelMotion {
  readonly id: string;
  readonly kind: 'part' | 'clip';
  readonly label: string;
  /** A part: its two ends as the author reads them (degrees or metres), share 0 at `from`. */
  readonly range?: { readonly from: number; readonly to: number; readonly unit: '°' | 'm' | '%'; readonly axis: 'x' | 'y' | 'z' };
  /** A joint of the kit (lot CLERK-2): its short name, the part of the body it is listed under, and its share at rest (0 for a model of Meshs). */
  readonly name?: string;
  readonly group?: string;
  readonly rest?: number;
  /** The name of its track in « Animer ». */
  readonly title?: string;
}

/** The joints of a model of the kit, as an animation drives them. */
export function kitMotions(model: string | undefined): ModelMotion[] | undefined {
  return kitJoints(model)?.map(joint => ({
    id: joint.id, kind: 'part' as const, name: joint.label, group: joint.group, rest: jointShare(joint, joint.rest), title: jointTitle(joint),
    label: `${joint.group} — ${joint.label.toLowerCase()}, de ${joint.from} à ${joint.to} ${joint.unit}`,
    range: { from: joint.from, to: joint.to, unit: joint.unit, axis: joint.axis },
  }));
}

/** The parts, then the clips, of a model: what an animation track can drive (`track.part`). */
export function modelMotions(manifest: Pick<ModelManifest, 'parts' | 'clips'>): ModelMotion[] {
  const turn = { x: 'X', y: 'Y', z: 'Z' } as const;
  return [
    ...manifest.parts.map(part => {
      const from = part.min ?? 0;
      const to = Math.round((from + part.travel) * 1e4) / 1e4;
      const unit = part.kind === 'turn' ? '°' as const : 'm' as const;
      const label = part.min === undefined
        ? `${part.id} — pièce, ${part.kind === 'turn' ? `tourne de ${part.travel}° autour de ${turn[part.axis]}` : `glisse de ${part.travel} m sur ${turn[part.axis]}`}`
        : `${part.id} — pièce, ${part.kind === 'turn' ? 'tourne' : 'glisse'} de ${from} à ${to} ${unit} ${part.kind === 'turn' ? 'autour de' : 'sur'} ${turn[part.axis]}`;
      return { id: part.id, kind: 'part' as const, label, ...(part.rest ? { rest: part.rest } : {}), range: { from, to, unit, axis: part.axis } };
    }),
    ...manifest.clips.map(clip => ({ id: clip.id, kind: 'clip' as const, label: `${clip.id} — clip « ${clip.name} »` })),
  ];
}

export function modelLabel(name: string) {
  const base = name.replace(/^.*[\\/]/, '').replace(/\.glb$/i, '');
  return base.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40) || 'Modèle';
}

/** `mdl-` and the first 16 hex digits of the SHA-256 of the bytes. */
export async function modelIdOf(bytes: Uint8Array) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>));
  return `mdl-${[...digest.slice(0, 8)].map(value => value.toString(16).padStart(2, '0')).join('')}`;
}
