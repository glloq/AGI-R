import { logicMechanisms } from './asset-kit';
import { createPiece } from './pieces';
import { isOptionalInput, ports, type Entity, type Room, type SignalType } from './room';
import { connect, refusal } from './wiring-graph';

type RoomLike = Pick<Room, 'entities' | 'links'>;
type Kind = keyof typeof ports;

/** One block an entry makes: a type of mechanism, with the settings and the name that go with this choice. */
export interface PaletteBlock {
  /** Stable within the palette: `pulse`, `and`, `times`… */
  readonly id: string;
  readonly kind: Kind;
  /** What the author picks: the name of the entry, or of this variant of it. */
  readonly name: string;
  /** Settings this choice starts with (over the defaults of the type). */
  readonly preset?: Readonly<Record<string, unknown>>;
  /** Name given to the block (the default name of the type otherwise). */
  readonly label?: string;
}
export interface PaletteEntry {
  /** What the entry is for, in the author's words. */
  readonly name: string;
  readonly hint: string;
  /** One block, or the variants of one idea (« toutes », « au moins une », « une seule »). */
  readonly blocks: readonly PaletteBlock[];
  /** Plumbing an author rarely needs: listed last, apart. */
  readonly advanced?: boolean;
}
export interface PaletteFamily { readonly id: string; readonly label: string; readonly hint: string; readonly entries: readonly PaletteEntry[] }

const one = (kind: Kind, name: string, hint: string, advanced = false): PaletteEntry => ({ name, hint, blocks: [{ id: kind, kind, name, label: name }], ...(advanced ? { advanced } : {}) });

/**
 * The blocks an author puts between an action and a reaction (docs/43), by what they are for:
 * eleven entries in five families, and one apart. Every logic mechanism stands here once, except
 * those of an animation: the rule sentence makes them from the animation itself. Presentation
 * only: the data keeps one type per block. A block is born with the name the palette gives it:
 * one word for one thing, in the menu and on the node (the graph writes its setting under it).
 */
export const palette: readonly PaletteFamily[] = [
  { id: 'conditions', label: 'Conditions', hint: 'Combiner des signaux oui/non', entries: [
    { name: 'Combiner', hint: 'De deux à quatre entrées. Actif quand toutes le sont, quand l’une au moins l’est, quand deux au moins le sont, ou quand une seule l’est. Se change ensuite d’un clic.', blocks: [
      { id: 'and', kind: 'and', name: 'Toutes (ET)', label: 'Toutes (ET)' }, { id: 'or', kind: 'or', name: 'Au moins une (OU)', label: 'Au moins une (OU)' },
      { id: 'or-2', kind: 'or', name: 'Au moins 2', label: 'Au moins 2', preset: { atLeast: 2 } }, { id: 'xor', kind: 'xor', name: 'Une seule', label: 'Une seule' },
    ] },
    one('not', 'Inverser (NON)', 'Actif quand son entrée ne l’est pas.'),
  ] },
  { id: 'memory', label: 'Mémoire', hint: 'Retenir, suivre un ordre, compter', entries: [
    one('latch', 'Retenir', 'Reste actif une fois déclenché, jusqu’à « remettre à zéro ». Son entrée « inverser » le bascule à chaque déclenchement.'),
    { name: 'Ordre', hint: 'Actif quand ses entrées ont été déclenchées dans l’ordre réglé, ou la même plusieurs fois.', blocks: [
      { id: 'sequence', kind: 'sequence', name: 'Dans l’ordre', label: 'Dans l’ordre' },
      { id: 'times', kind: 'sequence', name: 'Trois fois', preset: { steps: ['a', 'a', 'a'] }, label: 'Trois fois' },
    ] },
    one('count', 'Compter', 'Un nombre qui monte de 1 à chaque déclenchement, redescend, se remet à zéro. À lire avec « Comparer ».'),
  ] },
  { id: 'time', label: 'Temps', hint: 'Attendre, maintenir, répéter', entries: [
    { name: 'Temps', hint: 'Après : l’entrée doit rester active la durée. Pendant : actif la durée à chaque déclenchement. Toutes les : s’allume et s’éteint, un cycle par durée.', blocks: [
      { id: 'hold', kind: 'signal-timer', name: 'Après N s', preset: { mode: 'hold' }, label: 'Attente' },
      { id: 'pulse', kind: 'signal-timer', name: 'Pendant N s', preset: { mode: 'pulse' }, label: 'Impulsion' },
      { id: 'repeat', kind: 'signal-timer', name: 'Toutes les N s', preset: { mode: 'repeat' }, label: 'Clignoteur' },
    ] },
    one('tick-delay', 'Délai d’un pas', 'Recopie son entrée un pas plus tard : sert à fermer une boucle.', true),
  ] },
  { id: 'numbers', label: 'Nombres', hint: 'Comparer, calculer, fixer, choisir', entries: [
    one('compare', 'Comparer', 'Oui quand le nombre reçu est égal, au moins, au plus, entre deux bornes, ou l’un de ceux listés.'),
    one('sum', 'Calculer', 'A + B, A − B, A × B, le plus petit ou le plus grand de ses deux nombres.'),
    one('to-number', 'Valeur', 'Un nombre fixe ; ou une valeur quand son entrée est active, une autre sinon.'),
    { name: 'Choisir', hint: 'L’une ou l’autre de ses deux entrées, selon un oui/non.', blocks: [
      { id: 'number-select', kind: 'number-select', name: 'Entre deux nombres', label: 'Choisir un nombre' }, { id: 'boolean-select', kind: 'boolean-select', name: 'Entre deux oui/non', label: 'Choisir un oui/non' },
    ] },
  ] },
  { id: 'game', label: 'Jeu', hint: 'Ce que fait le niveau', entries: [
    { name: 'État du jeu', hint: 'Actif quand le niveau a commencé, ou quand ses objectifs sont atteints (une étape précise : dans ses réglages).', blocks: [
      { id: 'started', kind: 'game-state', name: 'Début du niveau', preset: { read: 'started' }, label: 'Début du niveau' },
      { id: 'complete', kind: 'game-state', name: 'Objectifs atteints', preset: { read: 'complete' }, label: 'Objectifs atteints' },
    ] },
  ] },
];
/** Every block of the palette, by its id. */
export const paletteBlocks: ReadonlyMap<string, PaletteBlock> = new Map(palette.flatMap(family => family.entries.flatMap(entry => entry.blocks.map(block => [block.id, block] as const))));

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
  const left = Object.keys(ports[block.mechanism!.type].inputs ?? {}).filter(name => name !== taken && !isOptionalInput(block.mechanism!.type, name));
  return left.length === 0 ? '' : left.length === 1 ? ` Reliez son autre entrée (${left[0]}).` : ` Reliez ses autres entrées (${left.join(', ')}).`;
}

/**
 * A new backstage block of `kind`, placed for what is picked (see `placement`), in one step.
 * The room is returned whole; the caller commits it.
 */
export function placeBlock<T extends RoomLike>(room: T, choice: Kind | PaletteBlock, target: PaletteTarget, near: readonly number[] = [0, 0, 0]): PlacedBlock & { readonly room: T } {
  const round = (value: number) => Number(value.toFixed(2));
  const { kind, preset = undefined, label = undefined } = typeof choice === 'string' ? { kind: choice } : choice;
  const piece = createPiece(room, kind, round((near[0] ?? 0) + 0.3), round((near[2] ?? 0) + 0.3));
  const block = { ...piece, ...(label ? { label } : {}), mechanism: { ...piece.mechanism, ...preset }, backstage: true } as Entity;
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

const gateWords = { and: 'ET', or: 'OU', xor: 'OU exclusif' } as const;
/** The name the palette gives each « Combiner » block (« Au moins 2 » for an OR that asks for more than one). */
const gateNames = { and: 'Toutes (ET)', or: 'Au moins une (OU)', xor: 'Une seule' } as const;
const gateName = (kind: GateKind, atLeast = 1) => (kind === 'or' && atLeast > 1 ? `Au moins ${atLeast}` : gateNames[kind]);
export type GateKind = keyof typeof gateWords;
export const isGate = (type: string | undefined): type is GateKind => type !== undefined && type in gateWords;

/**
 * A « Combiner » block becomes another one: all, at least one, only one. Same inputs, same
 * wires; a name that said the old rule (« Toutes (ET) », « Porte ET », « A ET B ») says the new one.
 */
export function switchGate<T extends RoomLike>(room: T, id: string, kind: GateKind, atLeast = 1): T {
  return { ...room, entities: room.entities.map(entity => {
    const old = entity.mechanism?.type;
    if (entity.id !== id || !isGate(old)) return entity;
    const before = entity.mechanism?.type === 'or' ? entity.mechanism.atLeast ?? 1 : 1;
    const asked = kind === 'or' ? Math.min(4, Math.max(1, Math.round(atLeast))) : 1;
    if (old === kind && before === asked) return entity;
    const label = entity.label === gateName(old, before) ? gateName(kind, asked)
      : entity.label.startsWith(`Porte ${gateWords[old]}`) ? `Porte ${gateWords[kind]}${entity.label.slice(`Porte ${gateWords[old]}`.length)}`
        : entity.label.replaceAll(` ${gateWords[old]} `, ` ${gateWords[kind]} `);
    return { ...entity, label, mechanism: { type: kind, ...(asked > 1 ? { atLeast: asked } : {}) } } as Entity;
  }) };
}

export const isLogicBlock = (entity: Pick<Entity, 'mechanism'> | undefined) =>
  entity?.mechanism !== undefined && (logicMechanisms as readonly string[]).includes(entity.mechanism.type);

/**
 * A logic block taken out of the wiring, the reverse of « insérer sur le fil »: when exactly one
 * of its inputs is driven and that source suits what the block commanded, the source drives it
 * again directly — the wire is sewn back. Otherwise its wires go with it.
 */
export function removeBlock<T extends RoomLike>(room: T, id: string): { readonly room: T; readonly healed: number; readonly text: string } | { readonly refusal: string } {
  const block = room.entities.find(entity => entity.id === id);
  if (!block || !isLogicBlock(block)) return { refusal: 'Seul un bloc logique se retire ici ; un objet de la salle se supprime depuis « Construire ».' };
  const name = (other: string) => room.entities.find(entity => entity.id === other)?.label ?? other;
  const into = room.links.filter(link => link.to === id);
  const out = room.links.filter(link => link.from === id);
  let next: T = { ...room, entities: room.entities.filter(entity => entity.id !== id), links: room.links.filter(link => link.from !== id && link.to !== id) };
  const healed: string[] = [];
  const source = into.length === 1 ? into[0]!.from : undefined;
  if (source !== undefined) {
    for (const link of out) {
      if (refusal(next, source, link.to, link.input)) continue;
      next = connect(next, source, link.to, link.input);
      healed.push(name(link.to));
    }
  }
  const cut = into.length + out.length - healed.length * 2;
  const text = healed.length
    ? `« ${block.label} » retiré : « ${name(source!)} » commande de nouveau ${healed.map(item => `« ${item} »`).join(', ')} directement.`
    : `« ${block.label} » retiré${cut > 0 ? `, avec ${into.length + out.length} fil${into.length + out.length > 1 ? 's' : ''}` : ''}.`;
  return { room: next, healed: healed.length, text };
}
