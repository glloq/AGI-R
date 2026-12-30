/**
 * Who starts an animation outside « Animer » (lot ANIMER-2a, docs/127): a reaction of
 * « Orchestrer » (« Jouer l’animation »), or a program of the terminal. Read from the shape of the
 * data, like « Logique du niveau » (level-logic.ts): an action has `do` and names its `clip`, a
 * node of a program has `type: 'animation'`. Without it, « Animer » said « elle ne jouera jamais »
 * of an animation a reaction plays (Complexe › « Sortie de boîte »). Editor code only.
 */
import { standIns } from '../own-moves';

export interface ClipStarter {
  /** `route`: a character plays it on its way (docs/238); `own`: in place of a movement of its own. */
  readonly kind: 'reaction' | 'terminal' | 'route' | 'own';
  /** Id of the reaction, of the terminal program, or of the character. */
  readonly id: string;
  readonly label: string;
  /** The first object its trigger listens to (a zone, a button): where « Orchestrer » opens on it. */
  readonly entity?: string;
  /** A reaction switched off starts nothing while it stays so. */
  readonly off?: boolean;
}

interface RouteMoves { readonly play?: string | undefined; readonly move?: string | undefined; readonly legs?: readonly { readonly play?: string | undefined }[] | undefined }
/** The animations a character plays along its route, each once. */
export const routeMoves = (route: RouteMoves | undefined): string[] => [...new Set([route?.move, route?.play, ...route?.legs?.map(leg => leg.play) ?? []].filter(clip => clip !== undefined))];

interface StarterRoom {
  readonly entities?: readonly { readonly id: string; readonly label: string; readonly route?: RouteMoves | undefined; readonly moves?: Readonly<Record<string, string>> | undefined; readonly variants?: Readonly<Record<string, string[]>> | undefined; readonly life?: { readonly plays?: string[] | undefined } | undefined; readonly modeTraits?: Readonly<Record<string, { readonly moves?: Readonly<Record<string, string>> | undefined; readonly life?: { readonly plays?: string[] | undefined } | undefined }>> | undefined }[] | undefined;
  readonly reactions?: readonly { readonly id?: string; readonly label?: string; readonly enabled?: boolean | undefined; readonly when?: readonly unknown[] }[] | undefined;
  readonly terminals?: readonly { readonly id?: string; readonly label?: string }[] | undefined;
}

const starts = new Set(['play', 'resume', 'rewind']);

function walk(value: unknown, found: Set<string>): void {
  if (Array.isArray(value)) { for (const item of value) walk(item, found); return; }
  if (!value || typeof value !== 'object') return;
  const o = value as Record<string, unknown>;
  if (typeof o.clip === 'string' && ((typeof o.do === 'string' && starts.has(o.do)) || o.type === 'animation')) found.add(o.clip);
  for (const inner of Object.values(o)) if (inner && typeof inner === 'object') walk(inner, found);
}

/** Clip id → what starts it from « Orchestrer » or the terminal, in document order. */
export function clipStarters(room: StarterRoom): Map<string, ClipStarter[]> {
  const out = new Map<string, ClipStarter[]>();
  const add = (clip: string, starter: ClipStarter) => {
    const list = out.get(clip);
    if (list) list.push(starter); else out.set(clip, [starter]);
  };
  for (const reaction of room.reactions ?? []) {
    const found = new Set<string>();
    walk(reaction, found);
    const listened = (reaction.when ?? []).map(trigger => (trigger as { entity?: unknown }).entity).find((entity): entity is string => typeof entity === 'string');
    for (const clip of found) add(clip, { kind: 'reaction', id: reaction.id ?? '', label: reaction.label ?? reaction.id ?? '', ...(listened ? { entity: listened } : {}), ...(reaction.enabled === false ? { off: true } : {}) });
  }
  for (const program of room.terminals ?? []) {
    const found = new Set<string>();
    walk(program, found);
    for (const clip of found) add(clip, { kind: 'terminal', id: program.id ?? '', label: program.label ?? program.id ?? '' });
  }
  for (const { id, label, route } of room.entities ?? []) for (const clip of routeMoves(route)) add(clip, { kind: 'route', id, label, entity: id });
  for (const { id, label, moves, modeTraits, variants, life } of room.entities ?? []) {
    const own = new Set([...standIns({ moves, modeTraits, variants }), ...[life, ...Object.values(modeTraits ?? {}).map(traits => traits.life)].flatMap(of => of?.plays ?? [])]);
    for (const clip of own) add(clip, { kind: 'own', id, label, entity: id });
  }
  return out;
}
