import type { Entity, Room, WallOpening } from '../content/room';
import { MAX_OPENINGS } from '../content/room';
import { freshId } from '../content/reaction-words';
import { newGate } from '../content/wall-gates';
import { freePlace, holesOf } from '../content/wall-openings';

/*
 * « Ouvertures » of a low wall or an interior wall (question 3192, docs/206): the same few lines in the
 * inspector of both. A button per opening goes in the middle of the longest free run; then its place along
 * the wall, its width, its bottom and its top, and the gate that shuts it.
 */

/** The wall shown: its parts' lengths, its height (m) and its openings. */
export interface OpenableWall { readonly lengths: readonly number[]; readonly height: number; readonly openings: readonly WallOpening[]; /** A part runs askew: no gate there. */ readonly askew?: boolean }
export interface OpeningsHost {
  room(): Room | undefined;
  wall(): OpenableWall | undefined;
  /** The wall's openings changed, with a gate to add to the level when one is new: one step of undo. */
  commit(openings: readonly WallOpening[], gate?: Entity): boolean;
  say(text: string): void;
}

const NEW = {
  gate: { label: 'Portillon', title: 'Une ouverture fermée par un portillon : il s’ouvre quand un bouton ou une réaction le commande', width: 0.9, from: 0, to: 2.1 },
  way: { label: 'Passage', title: 'Une ouverture libre, du sol à 2,1 m ou au sommet du muret', width: 0.9, from: 0, to: 2.1 },
  slot: { label: 'Fente', title: 'Une fente pour regarder à travers, à la hauteur des yeux de R-01 debout', width: 0.8, from: 0.4, to: 0.5 },
  crawl: { label: 'Passage bas', title: 'Un trou au ras du sol : R-01 n’y passe que replié', width: 0.7, from: 0, to: 0.33 },
} as const;
type Kind = keyof typeof NEW;
const cm = (value: number) => Math.round(value * 100);

/** What an opening is called, from its shape. */
export const openingName = (opening: WallOpening, height: number) =>
  opening.gate ? 'Portillon' : opening.from > 0.01 ? 'Fente' : opening.to < Math.min(0.36, height - 0.01) ? 'Passage bas' : 'Passage';

export function mountOpenings(host: OpeningsHost) {
  const element = document.createElement('section');
  element.className = 'wall-openings';
  element.dataset.wallOpenings = '';
  element.innerHTML = `<h4>Ouvertures</h4>
    <div class="room-free">${(Object.keys(NEW) as Kind[]).map(kind => `<button type="button" data-opening-add="${kind}" title="${NEW[kind].title}">+ ${NEW[kind].label}</button>`).join('')}</div>
    <ol data-opening-list></ol>
    <p class="room-size" data-opening-help hidden>Un portillon se choisit aussi dans la vue : son aspect et ce qui l’ouvre se règlent sur lui.</p>`;
  const list = element.querySelector<HTMLOListElement>('[data-opening-list]')!;
  let key = '';

  function refresh() {
    const wall = host.wall();
    element.hidden = !wall;
    if (!wall) { key = ''; return; }
    const next = JSON.stringify(wall);
    if (next === key) return;
    key = next;
    const total = wall.lengths.reduce((sum, length) => sum + length, 0), drawn = new Set(holesOf(wall.lengths, wall.height, wall.openings).flat().map(hole => hole.index));
    const gates = new Set(host.room()?.entities.map(entity => entity.id));
    const number = (index: number, field: 'width' | 'from' | 'to', label: string, value: number, min: number, max: number) =>
      `<label><span>${label}</span><input type="number" min="${min}" max="${max}" step="1" value="${cm(value)}" data-opening-field="${index}:${field}" aria-label="${label} de l’ouverture ${index + 1} (cm)">cm</label>`;
    list.innerHTML = wall.openings.map((opening, index) => {
      const top = Math.min(opening.to, wall.height), shut = opening.gate !== undefined && gates.has(opening.gate);
      return `<li data-opening="${index}"><b>${index + 1}. ${openingName(shut ? opening : { ...opening, gate: undefined } as WallOpening, wall.height)}</b><button type="button" data-opening-remove="${index}" aria-label="Retirer l’ouverture ${index + 1}" title="Retirer cette ouverture${shut ? ' et son portillon' : ''}">Retirer</button>
        <label class="wide">Place <input type="range" min="0" max="${total.toFixed(2)}" step="0.05" value="${opening.at}" data-opening-field="${index}:at" aria-label="Place de l’ouverture ${index + 1} le long du mur"></label>
        ${number(index, 'width', 'Largeur', opening.width, 10, 600)}${number(index, 'from', 'Bas', opening.from, 0, cm(wall.height) - 5)}${number(index, 'to', 'Haut', top, 5, cm(wall.height))}
        <label class="wide" title="${wall.askew ? 'Un portillon ne se pose que dans un mur droit, pas en biais' : 'Une porte qui glisse dans le mur, ou s’enfonce s’il est trop court'}"><input type="checkbox" data-opening-gate="${index}"${shut ? ' checked' : ''}${wall.askew ? ' disabled' : ''}> Fermée par un portillon</label>
        ${drawn.has(index) ? '' : '<p class="room-size">Pas de place ici : elle en recouvre une autre, ou le mur est trop court.</p>'}</li>`;
    }).join('');
    element.querySelector<HTMLElement>('[data-opening-help]')!.hidden = !wall.openings.some(opening => opening.gate);
    element.querySelector<HTMLButtonElement>('[data-opening-add="gate"]')!.disabled = wall.askew === true;
  }

  const gateFor = () => newGate(freshId('portillon', host.room()?.entities.map(entity => entity.id) ?? []));
  function change(index: number, make: (opening: WallOpening) => WallOpening, gate?: Entity) {
    const wall = host.wall();
    if (!wall) return;
    host.commit(wall.openings.map((opening, at) => (at === index ? make(opening) : opening)), gate);
    key = '';
    refresh();
  }

  element.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button'), wall = host.wall();
    if (!button || !wall) return;
    if (button.dataset.openingRemove !== undefined) {
      host.commit(wall.openings.filter((_, at) => at !== Number(button.dataset.openingRemove)));
    } else if (button.dataset.openingAdd) {
      const { width, from, to } = NEW[button.dataset.openingAdd as Kind], longest = Math.max(...wall.lengths);
      const wide = Math.min(width, Math.floor((longest - 0.1) * 20) / 20);
      const at = wide >= 0.1 ? freePlace(wall.lengths, wall.height, wall.openings, wide) : undefined;
      if (wall.openings.length >= MAX_OPENINGS) return host.say(`Un mur a au plus ${MAX_OPENINGS} ouvertures.`);
      if (at === undefined || from >= wall.height - 0.05) return host.say('Pas de place pour cette ouverture : le mur est trop court ou trop bas.');
      const gate = button.dataset.openingAdd === 'gate' ? gateFor() : undefined;
      host.commit([...wall.openings, { at, width: wide, from, to, ...(gate ? { gate: gate.id } : {}) }], gate);
    } else return;
    key = '';
    refresh();
  });
  element.addEventListener('change', event => {
    const input = event.target as HTMLInputElement;
    if (input.dataset.openingGate !== undefined) {
      const gate = input.checked ? gateFor() : undefined;
      change(Number(input.dataset.openingGate), ({ at, width, from, to }) => ({ at, width, from, to, ...(gate ? { gate: gate.id } : {}) }), gate);
      return;
    }
    const [index, field] = (input.dataset.openingField ?? '').split(':') as [string, 'at' | 'width' | 'from' | 'to' | undefined];
    const wall = host.wall();
    if (!field || !wall) return;
    const value = Number(input.value) / (field === 'at' ? 1 : 100), held = (low: number, high: number) => Math.round(Math.min(high, Math.max(low, value)) * 1e4) / 1e4;
    if (!Number.isFinite(value)) { key = ''; return refresh(); }
    change(Number(index), opening => field === 'at' ? { ...opening, at: held(0, 400) }
      : field === 'width' ? { ...opening, width: held(0.1, 6) }
      : field === 'from' ? { ...opening, from: held(0, Math.max(0, Math.min(opening.to, wall.height) - 0.05)) }
      // Up to the top: it stays cut through if the wall is raised.
      : { ...opening, to: value >= wall.height - 0.005 ? Math.max(wall.height, 2.1) : held(opening.from + 0.05, 10) });
  });
  return { element, refresh };
}
