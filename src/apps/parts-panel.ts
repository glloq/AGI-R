import { zoneOverRoom } from '../content/zone-room';
import { armPlaces, beltSpot, MARK_WORDS, PALLET_CARRIERS, PART_MARKS, PART_SHAPES, type PartShape } from '../content/parts';
import type { Entity, Mechanism, Room } from '../content/room';
import { fittable } from '../content/fittings';
import { fittingsSection } from './fittings-panel';
import { isStopper, servable } from '../content/line-stopper';
import { el } from './dom';

type Update = (id: string, change: (entity: Entity) => Entity, live?: boolean) => void;
type RoomEdit = (change: (room: Room) => Room, select?: string) => void;
type PartMechanism = Extract<Mechanism, { type: 'part-source' | 'part-station' | 'part-arm' | 'part-exit' | 'zone' }>;

const SHAPES: Record<PartShape, string> = {
  cube: 'Cube', cylinder: 'Cylindre', cone: 'Cône', frustum: 'Tronc de cône', prism: 'Prisme', pyramid: 'Pyramide', icosphere: 'Icosphère', polygon: 'Polygone', granules: 'Granulés',
};
/** Colours a source may draw from, and places an arm may serve, at most (room.ts). */
const MOST_COLORS = 12;
const MOST_VEHICLES = 4;

/** What a zone watches besides pieces: R-01 (nothing written), or a vehicle and its load. */
const ZONE_WATCHES = [['', 'R-01'], ['any', 'Tout véhicule'], ['loaded', 'Véhicule chargé'], ['full', 'Véhicule plein'], ['empty', 'Véhicule sans pièces']] as const;

/** Whether this object is a machine of a production line with something to choose here. */
export const hasPartsSection = ({ mechanism }: Entity) => ['part-source', 'part-station', 'part-arm', 'part-exit'].includes(mechanism?.type ?? '')
  // A zone of its own may watch for the pieces (docs/172), not one that belongs to a duct, a pit or a landing.
  || (mechanism?.type === 'zone' && !mechanism.pit && !mechanism.checkpoint && !mechanism.duct && !mechanism.fold);

/** The numbers of the mechanism (time, reach, places), in the sheet of the machine, before its plugs (docs/246). */
export function placeNumbers(section: HTMLElement, numbers: HTMLElement) {
  numbers.dataset.partsNumbers = '';
  const plugs = section.querySelector(':scope > [data-fittings]');
  if (plugs) plugs.before(numbers);
  else section.append(numbers);
}

/**
 * « Pièces » of the inspector (lot USINE-1, docs/161): what a machine makes, in which
 * colours, and which vehicles and which pile of pallets it works with. Its numbers (time, reach,
 * places) stay in the mechanism's own fields.
 */
export function partsSection(entity: Entity, update: Update, room?: Room, edit?: RoomEdit): HTMLElement {
  const mechanism = entity.mechanism as PartMechanism;
  const section = el('section', { className: 'form-settings platform-settings' }, el('h3', {}, mechanism.type === 'zone' ? 'Zone de présence' : 'Pièces'));
  section.dataset.partsSettings = mechanism.type;
  /** Keys set to undefined are taken off. */
  const write = (change: Record<string, unknown>, live = false) => {
    let next: Entity | undefined;
    update(entity.id, item => (next = { ...item, mechanism: Object.fromEntries(Object.entries({ ...item.mechanism, ...change }).filter(([, value]) => value !== undefined)) as unknown as Mechanism }), live);
    if (live || !next) return;
    const drawn = partsSection(next, update, room, edit), numbers = section.querySelector<HTMLElement>(':scope > [data-parts-numbers]');
    if (numbers) placeNumbers(drawn, numbers);
    section.replaceWith(drawn);
  };
  const hint = (text: string) => el('p', { className: 'hint' }, text);
  const pick = (label: string, key: string, now: string, options: readonly (readonly [string, string])[]) => {
    const select = el('select', {}, ...options.map(([value, text]) => {
      const option = el('option', { value }, text);
      option.selected = value === now;
      return option;
    }));
    select.setAttribute('aria-label', label);
    select.dataset.parts = key;
    select.onchange = () => write({ [key]: select.value || undefined, ...(key === 'part' ? { vehicle: undefined, ...(select.value || mechanism.type !== 'zone' ? {} : { partColor: undefined, partMark: undefined }) } : {}) });
    return el('label', { className: 'settings-slider' }, label, select);
  };
  const swatch = (value: string, label: string, change: (color: string, live: boolean) => void) => {
    const input = el('input', { type: 'color', value });
    input.setAttribute('aria-label', label);
    input.oninput = () => change(input.value, true);
    input.onchange = () => change(input.value, false);
    return input;
  };
  const shapes = PART_SHAPES.map(shape => [shape, SHAPES[shape]] as const);
  const marks = PART_MARKS.map(mark => [mark, MARK_WORDS[mark][0]!.toUpperCase() + MARK_WORDS[mark].slice(1)] as const);
  const piles = (label: string, now: string | undefined) => {
    const found = (room?.entities ?? []).filter(item => item.mechanism?.type === 'part-stock');
    return pick(label, 'stock', now ?? '', [['', found.length ? 'Aucune' : 'Aucune (posez une pile de palettes)'], ...found.map(item => [item.id, item.label] as const)]);
  };

  /** Its options and points (docs/172), under its own settings. */
  const done = () => { if (edit && room && fittable(entity)) section.append(fittingsSection(entity, room, edit)); return section; };

  /** The colour watched for, under its choice. */
  const sensed = (color: string | undefined) => {
    const select = section.querySelector<HTMLSelectElement>('[data-parts="partColor"]')!;
    select.onchange = () => write({ partColor: select.value ? '#ff3424' : undefined });
    if (color) {
      const input = swatch(color, 'Couleur détectée', (partColor, live) => write({ partColor }, live));
      input.dataset.partsSensed = '';
      select.after(input);
    }
  };
  if (mechanism.type === 'zone') {
    // The sensor made for it sees nothing else; a plain zone can also watch for R-01 or a vehicle.
    const only = entity.model === 'part-sensor';
    // One choice for what it watches: R-01, a vehicle or the pieces of a line (docs/200).
    const pieces = [['any', 'Toutes les pièces'], ...shapes] as const;
    const watched = el('select', {}, ...(only ? [] : ZONE_WATCHES.map(([value, text]) => el('option', { value: `v:${value}` }, text))),
      el('optgroup', { label: 'Pièces d’une ligne de production' }, ...pieces.map(([value, text]) => el('option', { value }, text))));
    watched.value = mechanism.part ?? `v:${mechanism.vehicle ?? ''}`;
    watched.setAttribute('aria-label', 'Réagit à');
    watched.dataset.parts = 'part';
    watched.onchange = () => write(watched.value.startsWith('v:') ? { vehicle: watched.value.slice(2) || undefined, part: undefined, partColor: undefined, partMark: undefined } : { part: watched.value, vehicle: undefined });
    section.append(el('label', { className: 'settings-slider' }, 'Réagit à', watched));
    if (mechanism.vehicle) section.append(hint('Un véhicule est un robot mobile qui suit un trajet. R-01 ne la déclenche plus : reliée à une porte, elle fait une trappe réservée aux véhicules.'));
    const over = !only && !entity.model && room ? zoneOverRoom(room, entity) : undefined;
    if (over) {
      const cover = el('button', { type: 'button', title: `La zone prend toute la pièce « ${over.label} », à 30 cm des murs` }, '⛶ Couvrir toute la pièce');
      cover.dataset.zoneCover = '';
      cover.disabled = JSON.stringify([over.zone.position, over.zone.size, over.zone.colliders]) === JSON.stringify([entity.position, entity.size, entity.colliders]);
      cover.onclick = () => {
        let next: Entity | undefined;
        update(entity.id, item => (next = room && zoneOverRoom(room, item)?.zone) ?? item);
        if (next) section.replaceWith(partsSection(next, update, room, edit));
      };
      section.append(cover);
    }
    if (!mechanism.part) return section;
    section.append(pick('De couleur', 'partColor', mechanism.partColor ? 'set' : '', [['', 'Toutes les couleurs'], ['set', 'Une couleur']]));
    section.append(pick('Avec la trace', 'partMark', mechanism.partMark ?? '', [['', 'Peu importe'], ...marks]));
    sensed(mechanism.partColor);
    section.append(hint('Actif tant qu’une de ces pièces est dans son volume, même en partie. Reliez-le à ce qu’il commande : tapis, machine, voyant, compteur.'));
    return section;
  }
  if (mechanism.type === 'part-source') {
    section.append(pick('Forme des pièces', 'shape', mechanism.shape, shapes));
    const row = el('div', { className: 'platform-choices', role: 'group' });
    row.setAttribute('aria-label', 'Couleurs au hasard');
    const { colors } = mechanism;
    colors.forEach((color, index) => {
      const input = swatch(color, `Couleur ${index + 1}`, (value, live) => write({ colors: colors.map((old, k) => (k === index ? value : old)) }, live));
      input.dataset.partsColor = String(index);
      const remove = el('button', { type: 'button', className: 'platform-point-remove', title: 'Retirer cette couleur' }, '×');
      remove.dataset.partsColorRemove = String(index);
      remove.disabled = colors.length === 1;
      remove.onclick = () => write({ colors: colors.filter((_, k) => k !== index) });
      row.append(el('span', {}, input, remove));
    });
    const add = el('button', { type: 'button', className: 'platform-point-add' }, '+ Couleur');
    add.dataset.partsColorAdd = '';
    add.disabled = colors.length >= MOST_COLORS;
    add.onclick = () => write({ colors: [...colors, '#ffffff'] });
    row.append(add);
    section.append(el('div', { className: 'platform-group' }, el('span', { className: 'platform-label' }, 'Couleurs au hasard'), row));
    section.append(hint('Posez un convoyeur dessous : les pièces y tombent une à une.'));
    return done();
  }
  if (mechanism.type === 'part-station') {
    if (mechanism.passage === 'push') {
      section.append(pick('Pousse', 'part', mechanism.part ?? '', [['', 'Toutes les pièces'], ...shapes]), pick('De couleur', 'partColor', mechanism.partColor ? 'set' : '', [['', 'Toutes les couleurs'], ['set', 'Une couleur']]));
      section.append(pick('Avec la trace', 'partMark', mechanism.partMark ?? '', [['', 'Peu importe'], ...marks]));
      sensed(mechanism.partColor);
      section.append(hint('Placez-le au-dessus d’un convoyeur, et un second convoyeur derrière lui : les pièces choisies y sont poussées, les autres continuent. Un fil vers sa « marche » le commande aussi.'));
      return done();
    }
    if (mechanism.passage === 'lift') {
      section.append(hint('Un convoyeur entre en bas, un second part en haut, juste devant : la pièce y est posée. S’il est plein, elle attend.'));
      return done();
    }
    if (mechanism.passage === 'wrap') {
      section.append(hint('Un véhicule chargé par un bras s’arrête dessous : tout son chargement est filmé d’un coup. Sa sortie s’allume quand c’est fini : à l’étape du trajet, « repart quand » cette machine le dit.'));
      return done();
    }
    if (isStopper(entity)) {
      const served = (room?.entities ?? []).filter(item => item.id !== entity.id && servable(item));
      section.append(pick('Laisse passer', 'feeds', mechanism.feeds ?? '', [['', 'Une pièce à la fois, après la durée'], ...served.map(item => [item.id, `Quand elle est prête : ${item.label}`] as const)]));
      section.append(hint(mechanism.feeds ? 'La machine est prête quand elle marche, qu’elle est vide et que la pièce envoyée y est arrivée. Sa sortie est active tant qu’une pièce attend son tour.' : 'Il espace les pièces. Choisissez une machine plus loin sur la ligne pour n’en laisser passer une qu’à son appel.'));
      return done();
    }
    if ((mechanism.passage ?? 'stop') === 'stop') {
      const count = pick('Prend', 'gather', String(mechanism.gather ?? ''), [['', 'Une pièce à la fois'], ...Array.from({ length: 11 }, (_, k) => [String(k + 2), `${k + 2} pièces pour en faire une`] as const)]);
      count.querySelector('select')!.onchange = event => write({ gather: Number((event.target as HTMLSelectElement).value) || undefined });
      section.append(count);
      if (mechanism.gather) section.append(hint('Elle prend les pièces une à une, puis travaille la dernière, qui repart à la place de toutes. Sa sortie ne s’allume que pour celle-là.'));
    }
    if ((mechanism.passage ?? 'stop') === 'stop') {
      const count = pick('Rend', 'spread', String(mechanism.spread ?? ''), [['', 'Une pièce'], ...Array.from({ length: 11 }, (_, k) => [String(k + 2), `${k + 2} pièces, l’une après l’autre`] as const)]);
      count.querySelector('select')!.onchange = event => write({ spread: Number((event.target as HTMLSelectElement).value) || undefined });
      section.append(count);
      if (mechanism.spread) section.append(hint('Les pièces en plus sont prises parmi celles qui attendent à l’arrivée. S’il en manque, elle en rend moins et la ligne continue.'));
    }
    if ((mechanism.passage ?? 'stop') === 'stop' && !mechanism.gather && !mechanism.spread) {
      const bad = pick('Contrôle', 'reject', String(mechanism.reject ?? ''), [['', 'Toutes bonnes'], ...[2, 3, 4, 5, 6, 8, 10, 15, 20].map(n => [String(n), `Un rebut sur ${n}`] as const)]);
      bad.querySelector('select')!.onchange = event => write({ reject: Number((event.target as HTMLSelectElement).value) || undefined });
      section.append(bad);
      if (mechanism.reject) section.append(hint('La pièce refusée porte une croix rouge. Un pousseur réglé sur cette trace la retire du tapis, un capteur la signale.'));
    }
    section.append(pick('En ressort', 'shape', mechanism.shape ?? '', [['', 'La même forme'], ...shapes]));
    section.append(pick('Couleur', 'color', mechanism.color ? 'set' : '', [['', 'La même couleur'], ['set', 'Repeinte en']]));
    const select = section.querySelector<HTMLSelectElement>('[data-parts="color"]')!;
    select.onchange = () => write({ color: select.value ? '#ffffff' : undefined });
    if (mechanism.color) {
      const input = swatch(mechanism.color, 'Couleur de la peinture', (color, live) => write({ color }, live));
      input.dataset.partsPaint = '';
      select.after(input);
    }
    section.append(pick('Trace laissée', 'mark', mechanism.mark ?? '', [['', 'Aucune'], ...marks]));
    if (mechanism.mark) section.append(hint('Se voit sur les cubes, les cylindres et les polygones, jusqu’à ce qu’une machine change leur forme.'));
    section.append(hint(mechanism.passage === 'top' ? 'Faites finir un convoyeur au-dessus de la machine : les pièces y tombent, et ressortent sur un second convoyeur qui passe dessous.'
      : mechanism.passage === 'through' ? 'Placez la machine au-dessus d’un convoyeur : les pièces la traversent sans s’arrêter. Tant que son entrée est inactive, elle garde celles qui sont dedans.' : 'Placez la machine au milieu d’un convoyeur : elle arrête chaque pièce qui passe dessous. Tant que son entrée est inactive, elle la garde.'));
    return done();
  }
  if (mechanism.type === 'part-exit') {
    section.append(piles('Rend des palettes à', mechanism.stock), hint('Les pièces et les palettes pleines qui entrent dans ce volume disparaissent. Relié à une pile (« pile à refaire » vers « marche »), il pose des palettes vides sur le véhicule arrêté là.'));
    return section;
  }
  const vehicles = (room?.entities ?? []).filter(item => PALLET_CARRIERS.includes(item.model ?? ''));
  // The belts it reaches, for an arm that hands the pieces on; one chosen stays listed out of reach, to be taken off.
  const belts = mechanism.from?.length ? [] : (room?.entities ?? []).filter(item => item.mechanism?.type === 'conveyor' && (mechanism.onto.includes(item.id) || beltSpot(entity.position, mechanism.reach, { ...item, mechanism: item.mechanism }) !== undefined));
  const choose = (label: string, key: 'onto' | 'from' | 'empties', now: readonly string[], help: string) => {
    const list = el('div', { className: 'platform-choices', role: 'group' }, ...(key === 'onto' ? [...vehicles, ...belts] : vehicles).map(item => {
      const on = now.includes(item.id);
      const button = el('button', { type: 'button', className: 'platform-choice', title: item.label }, item.label);
      button.dataset[{ onto: 'partsOnto', from: 'partsFrom', empties: 'partsEmpties' }[key]] = item.id;
      button.setAttribute('aria-pressed', String(on));
      button.disabled = !on && (armPlaces(mechanism).includes(item.id) || now.length >= MOST_VEHICLES);
      button.onclick = () => {
        const next = on ? now.filter(id => id !== item.id) : [...now, item.id];
        write({ [key]: key !== 'onto' && !next.length ? undefined : next });
      };
      return button;
    }));
    list.setAttribute('aria-label', label);
    section.append(el('div', { className: 'platform-group' }, el('span', { className: 'platform-label', title: help }, label), list));
  };
  if (!vehicles.length && !belts.length) section.append(hint('Posez d’abord un emplacement de palette, un AGV porte-palette ou un camion autonome, ou un second tapis : le bras charge ce qui est arrêté à sa portée.'));
  else {
    choose('Charge', 'onto', mechanism.onto, 'Les emplacements et véhicules qu’il remplit, le premier à portée d’abord ; sinon le premier tapis où il y a la place');
    if (vehicles.length) choose('Décharge les palettes de', 'from', mechanism.from ?? [], 'Avec des fourches : il prend là les palettes pleines et les pose sur ce qu’il charge');
    if (mechanism.from?.length) choose('Reçoit des palettes vides de', 'empties', mechanism.empties ?? [], 'Ce véhicule n’apporte que des palettes vides : le bras les range sur sa pile et n’y pose rien');
  }
  section.append(piles('Pile de palettes vides', mechanism.stock));
  section.append(hint(mechanism.from?.length
    ? 'Il débarrasse d’abord les palettes vides du camion, puis y pose les pleines. « En largeur » et « en longueur » comptent les places du camion.'
    : 'Il prend les pièces arrêtées au bout d’un convoyeur. Un véhicule repart quand un point de son trajet « attend » ce bras.'));
  return done();
}
