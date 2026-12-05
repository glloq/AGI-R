import { descendants } from './hierarchy';
import { ROOM_LIMITS, type Entity, type Room } from './room';
import { copyEntities } from './room-edit';
import { isLogicBlock, removeBlock } from './wiring-palette';

/**
 * Several nodes of the wiring handled at once (docs/44, B13): a whole montage duplicated with
 * its wires, several logic blocks removed together. Ordinary changes of the room, each one to
 * commit as one undo step.
 */
type RoomLike = Pick<Room, 'entities' | 'links'>;
type Link = RoomLike['links'][number];

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

/** What a copy adds to the name of its model: « (copie) », « (copie 2) ». */
export const COPY_TAG = / \(copie(?: \d+)?\)$/;
/** A name for a copy that no object of the room bears yet: « Porte (copie) », « Porte (copie 2) ». */
function copyLabel(label: string, taken: Set<string>): string {
  const base = label.replace(COPY_TAG, '');
  for (let serial = 1; ; serial++) {
    const tail = serial === 1 ? ' (copie)' : ` (copie ${serial})`;
    const name = `${base.slice(0, 80 - tail.length)}${tail}`;
    if (!taken.has(name)) { taken.add(name); return name; }
  }
}

export interface Duplicated<T> {
  readonly room: T;
  readonly copies: readonly Entity[];
  /** The copy of each source, by id. */
  readonly ids: ReadonlyMap<string, string>;
  /** Wires copied between two copies; wires a copy keeps from a source left out; wires out that could not be copied. */
  readonly wires: { readonly inside: number; readonly kept: number; readonly dropped: number };
  readonly text: string;
}

/**
 * The room with a copy of the entities `ids`, of what is attached below them and of their wiring.
 * A wire between two of them is copied between their copies. A wire that comes from outside is
 * kept: the copy reads the same source as its model, so a copied montage works at once. A wire
 * that goes out is not copied: the input it drives has one wire already. Copies stand `offset`
 * metres further in the room, like « Coller » in « Construire », and bear the name of their model
 * with « (copie) »: a sentence that reads two counters must not give them the same name.
 */
export function duplicateMontage<T extends RoomLike>(room: T, ids: readonly string[], offset = 0.25): Duplicated<T> | { readonly refusal: string } {
  const heads = new Set(ids);
  const chosen = new Set([...ids, ...descendants(room.entities, ids)]);
  const sources = room.entities.filter(entity => chosen.has(entity.id));
  if (!sources.length) return { refusal: 'Sélectionnez d’abord les nœuds à dupliquer.' };
  // One controller per animation: a second one would fight the first for the same clip.
  const controller = sources.find(entity => entity.mechanism?.type === 'animation');
  if (controller) return { refusal: `« ${controller.label} » commande une animation : une animation n’a qu’un contrôleur. Retirez-le de la sélection (Maj+clic), ou dupliquez l’animation dans « Animer ».` };
  const made = copyEntities(sources, new Set(room.entities.map(entity => entity.id)), offset);
  if (!made.copies.length) return { refusal: 'Rien de ce qui est sélectionné ne se duplique.' };
  const labels = new Set(room.entities.map(entity => entity.label));
  const copies = made.copies.map(copy => ({ ...copy, label: copyLabel(copy.label, labels) }));
  const links: Link[] = [];
  const wires = { inside: 0, kept: 0, dropped: 0 };
  for (const link of room.links) {
    const to = made.ids.get(link.to);
    const from = made.ids.get(link.from);
    if (to !== undefined) {
      links.push({ ...link, from: from ?? link.from, to });
      if (from !== undefined) wires.inside++; else wires.kept++;
    } else if (from !== undefined) wires.dropped++;
  }
  if (room.entities.length + copies.length > ROOM_LIMITS.entities) return { refusal: `La salle passerait à ${room.entities.length + copies.length} objets : le plafond est de ${ROOM_LIMITS.entities}, blocs en coulisses compris.` };
  if (room.links.length + links.length > ROOM_LIMITS.links) return { refusal: `La salle passerait à ${room.links.length + links.length} fils : le plafond est de ${ROOM_LIMITS.links}.` };
  const main = sources.filter(entity => heads.has(entity.id) && made.ids.has(entity.id));
  const below = copies.length - main.length;
  const several = copies.length > 1;
  const among = wires.inside ? ` avec ${plural(wires.inside, 'fil', 'fils')} entre eux` : '';
  const notes = [
    wires.kept ? `${plural(wires.kept, 'fil venu d’ailleurs est gardé', 'fils venus d’ailleurs sont gardés')} (${several ? 'les copies lisent' : 'la copie lit'} les mêmes sources)` : '',
    wires.dropped ? `${plural(wires.dropped, 'fil sortant n’est pas copié', 'fils sortants ne sont pas copiés')} (l’entrée a déjà son fil)` : '',
  ].filter(Boolean);
  const first = `${main.length === 1 ? `« ${main[0]!.label} » dupliqué` : `${main.length} nœuds dupliqués`}${below > 0 ? ` (et ${plural(below, 'pièce attachée', 'pièces attachées')})` : ''}`;
  const far = `${Math.round(offset * 100)} cm plus loin dans la salle`;
  return {
    room: { ...room, entities: [...room.entities, ...copies], links: [...room.links, ...links] }, copies, ids: made.ids, wires,
    text: `${first}${among}${notes.map(note => ` ; ${note}`).join('')}. ${main.length > 1 ? 'Les copies sont sélectionnées' : 'La copie est sélectionnée'}, ${far}. Ctrl+Z pour revenir.`,
  };
}

/**
 * The room without the logic blocks among `ids`, each one taken out as `removeBlock` does (the
 * wire it stood on is sewn back when it can be). Objects of the room are left: they are deleted
 * from « Construire ».
 */
export function removeBlocks<T extends RoomLike>(room: T, ids: readonly string[]): { readonly room: T; readonly removed: number; readonly text: string } | { readonly refusal: string } {
  const blocks = ids.flatMap(id => room.entities.find(entity => entity.id === id && isLogicBlock(entity)) ?? []);
  const others = ids.length - blocks.length;
  if (!blocks.length) return { refusal: 'Aucun bloc logique dans la sélection : un objet de la salle se supprime depuis « Construire ».' };
  let next = room;
  let healed = 0;
  for (const block of blocks) {
    const result = removeBlock(next, block.id);
    if ('refusal' in result) continue;
    next = result.room;
    healed += result.healed;
  }
  const wires = room.links.length - next.links.length;
  return {
    room: next, removed: blocks.length,
    text: `${plural(blocks.length, 'bloc retiré', 'blocs retirés')}${wires > 0 ? `, ${plural(wires, 'fil', 'fils')} de moins` : ''}${healed ? ` (${plural(healed, 'fil recousu', 'fils recousus')})` : ''}.${others > 0 ? ` ${plural(others, 'objet de la salle est gardé', 'objets de la salle sont gardés')} : ils se suppriment depuis « Construire ».` : ''} Ctrl+Z pour revenir.`,
  };
}
