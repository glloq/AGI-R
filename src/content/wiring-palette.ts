import { createPiece } from './pieces';
import { ports, type Entity, type Room, type SignalType } from './room';
import { connect, refusal } from './wiring-graph';

type RoomLike = Pick<Room, 'entities' | 'links'>;
type Kind = keyof typeof ports;

export interface PaletteEntry {
  readonly kind: Kind;
  /** What the block does, in the author's words; the usual name of the gate in brackets. */
  readonly name: string;
  readonly hint: string;
  /** Plumbing an author rarely needs: listed last, apart. */
  readonly advanced?: boolean;
}
export interface PaletteFamily { readonly id: string; readonly label: string; readonly hint: string; readonly entries: readonly PaletteEntry[] }

/**
 * The blocks an author puts between an action and a reaction (docs/43), by what they are for.
 * Every logic mechanism stands here once, except those of an animation: the rule sentence makes
 * them from the animation itself. Presentation only: the data keeps one type per block.
 */
export const palette: readonly PaletteFamily[] = [
  { id: 'conditions', label: 'Conditions', hint: 'Combiner des signaux oui/non', entries: [
    { kind: 'and', name: 'Toutes (ET)', hint: 'Actif quand ses deux entrées le sont.' },
    { kind: 'or', name: 'Au moins une (OU)', hint: 'Actif dès qu’une de ses deux entrées l’est.' },
    { kind: 'xor', name: 'Une seule (OU exclusif)', hint: 'Actif quand une seule de ses deux entrées l’est.' },
    { kind: 'not', name: 'Le contraire (NON)', hint: 'Actif quand son entrée ne l’est pas.' },
  ] },
  { id: 'memory', label: 'Mémoire', hint: 'Retenir, suivre un ordre', entries: [
    { kind: 'latch', name: 'Retenir (bascule)', hint: 'Reste actif une fois déclenché, jusqu’à « effacer ».' },
    { kind: 'sequence', name: 'Dans l’ordre (séquence)', hint: 'Actif quand ses entrées ont été déclenchées dans l’ordre réglé ; « a, a, a » compte trois fois.' },
  ] },
  { id: 'time', label: 'Temps', hint: 'Attendre', entries: [
    { kind: 'signal-timer', name: 'Tenu N secondes (minuterie)', hint: 'Actif quand son entrée est restée active la durée réglée.' },
    { kind: 'tick-delay', name: 'Délai d’un pas', hint: 'Recopie son entrée un pas plus tard : sert à fermer une boucle.', advanced: true },
  ] },
  { id: 'numbers', label: 'Nombres', hint: 'Comparer, calculer, choisir', entries: [
    { kind: 'compare', name: 'Comparer', hint: 'Oui quand le nombre reçu est égal, au moins, au plus, entre deux bornes, ou l’un de ceux listés.' },
    { kind: 'sum', name: 'Additionner', hint: 'La somme de ses deux nombres.' },
    { kind: 'to-number', name: 'Oui/non en nombre', hint: '1 quand son entrée est active, 0 sinon.' },
    { kind: 'number-select', name: 'Choisir un nombre', hint: 'L’un ou l’autre de deux nombres, selon un oui/non.' },
    { kind: 'boolean-select', name: 'Choisir un oui/non', hint: 'L’un ou l’autre de deux signaux, selon un troisième.', advanced: true },
  ] },
];

/** A wire or a node picked in the graph: where the new block goes. */
export interface PaletteTarget {
  readonly edge?: { readonly from: string; readonly to: string; readonly input: string };
  readonly node?: string;
}
/** `insert`: on the wire; `append`: fed by the node's output; `free`: wired to nothing. */
export type Placement = { readonly how: 'insert' | 'append'; readonly from: string; readonly input: string } | { readonly how: 'free' };

const outputOf = (room: RoomLike, id: string): SignalType | undefined => {
  const mechanism = room.entities.find(entity => entity.id === id)?.mechanism;
  return mechanism && ports[mechanism.type].output;
};
/** The first input of a block of `kind` that takes a signal of `type`. */
const inputFor = (kind: Kind, type: SignalType | undefined) =>
  Object.entries(ports[kind].inputs ?? {}).find(([, wanted]) => wanted === type)?.[0];

/**
 * Where a new block of `kind` would go for what is picked. On a wire it takes the wire's place
 * when it accepts the source and gives what the input expects; otherwise it is fed by the source
 * and the wire stays. On a node that emits, it is fed by it. Otherwise it stands alone.
 */
export function placement(room: RoomLike, kind: Kind, target: PaletteTarget): Placement {
  const { edge } = target;
  if (edge) {
    const input = inputFor(kind, outputOf(room, edge.from));
    const to = room.entities.find(entity => entity.id === edge.to)?.mechanism;
    const expected = to && ports[to.type].inputs?.[edge.input];
    if (input && ports[kind].output === expected) return { how: 'insert', from: edge.from, input };
    if (input) return { how: 'append', from: edge.from, input };
    return { how: 'free' };
  }
  const input = target.node === undefined ? undefined : inputFor(kind, outputOf(room, target.node));
  return input && target.node !== undefined ? { how: 'append', from: target.node, input } : { how: 'free' };
}

export interface PlacedBlock { readonly room: RoomLike; readonly block: Entity; readonly how: Placement['how']; readonly text: string }

/** The inputs of a block still to wire, in words: « sa seconde entrée », « ses entrées ». */
function remaining(block: Entity, taken?: string) {
  const left = Object.keys(ports[block.mechanism!.type].inputs ?? {}).filter(name => name !== taken);
  return left.length === 0 ? '' : left.length === 1 ? ` Reliez son autre entrée (${left[0]}).` : ` Reliez ses autres entrées (${left.join(', ')}).`;
}

/**
 * A new backstage block of `kind`, placed for what is picked (see `placement`), in one step.
 * The room is returned whole; the caller commits it.
 */
export function placeBlock<T extends RoomLike>(room: T, kind: Kind, target: PaletteTarget, near: readonly number[] = [0, 0, 0]): PlacedBlock & { readonly room: T } {
  const round = (value: number) => Number(value.toFixed(2));
  const block = { ...createPiece(room, kind, round((near[0] ?? 0) + 0.3), round((near[2] ?? 0) + 0.3)), backstage: true } as Entity;
  const name = (id: string) => room.entities.find(entity => entity.id === id)?.label ?? id;
  const added = { ...room, entities: [...room.entities, block] };
  const place = placement(room, kind, target);
  if (place.how === 'free' || refusal(added, place.from, block.id, place.input)) {
    const why = target.edge || target.node !== undefined ? ' Ce bloc ne se branche pas sur ce qui est sélectionné.' : '';
    return { room: added, block, how: 'free', text: `« ${block.label} » ajouté en coulisses, dans « Non reliés ».${why} Tirez un fil vers ses entrées, puis de sa sortie.` };
  }
  const fed = connect(added, place.from, block.id, place.input);
  if (place.how === 'insert' && target.edge) {
    return {
      room: connect(fed, block.id, target.edge.to, target.edge.input), block, how: 'insert',
      text: `« ${block.label} » inséré entre « ${name(target.edge.from)} » et « ${name(target.edge.to)} », en coulisses.${remaining(block, place.input)}`,
    };
  }
  return { room: fed, block, how: 'append', text: `« ${block.label} » branché à la sortie de « ${name(place.from)} », en coulisses.${remaining(block, place.input)} Tirez ensuite un fil de sa sortie.` };
}
