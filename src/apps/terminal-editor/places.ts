import type { Room } from '../../content/room';
import { roomRects } from '../../content/room-rects';
import { isZiaScreenModel } from '../../content/zia-screens';
import { ZIA_NETWORK_WORDS, type ZiaNetwork } from '../../content/zia';
import { SPEAKER_REACH } from '../../runtime/zia';
import { ZIA_REACH } from '../../runtime/zia-screen';
import { h } from './dom';

/**
 * « Lieux de ZIA » (lot Z-9, greg 2026-12-12): the level's plan, small, in the left column of the
 * ZIA page, instead of the 3D view. Each room in the colour of her network (a click changes it:
 * bon → moyen → faible → coupé), her terminal, her screens (3 m where she reacts) and the speakers
 * (8 m where her bubble carries without network). Drawn in SVG when the room changes only.
 */

const COLOURS: Readonly<Record<ZiaNetwork, string>> = { 3: '#2f6b3a', 2: '#5b6b25', 1: '#7a4d1c', 0: '#6b2424' };
const NEXT: Readonly<Record<ZiaNetwork, ZiaNetwork>> = { 3: 2, 2: 1, 1: 0, 0: 3 };
const SVG = 'http://www.w3.org/2000/svg';

const svg = <K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number>, text?: string) => {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  if (text) node.textContent = text;
  return node;
};

export interface PlacesHost {
  room(): Room | undefined;
  /** The entity of the level's terminal, if any. */
  terminal(): string | undefined;
  commit(room: Room): boolean;
  report(text: string): void;
}

export function mountPlaces(host: PlacesHost) {
  const storeySelect = h('select');
  storeySelect.setAttribute('aria-label', 'Étage montré');
  storeySelect.dataset.ziaPlacesStorey = '';
  const drawing = document.createElementNS(SVG, 'svg');
  drawing.classList.add('zia-places-plan');
  drawing.setAttribute('role', 'img');
  const legend = h('p', { className: 'term-note zia-places-legend' });
  const element = h('details', { className: 'zia-places', open: true },
    h('summary', { textContent: 'Lieux de ZIA' }), storeySelect, drawing, legend);
  element.dataset.ziaPlaces = '';
  let storey = 0;
  let drawn = '';
  storeySelect.onchange = () => { storey = Number(storeySelect.value); drawn = ''; render(); };

  function setNetwork(id: string) {
    const room = host.room();
    const plan = room?.floorPlan;
    if (!room || !plan) return;
    const target = plan.rooms.find(item => item.id === id);
    if (!target) return;
    const next = NEXT[(target.ziaNetwork ?? 3) as ZiaNetwork];
    const rooms = plan.rooms.map(item => {
      if (item.id !== id) return item;
      const copy = { ...item, ziaNetwork: next };
      if (next === 3) delete (copy as { ziaNetwork?: number }).ziaNetwork;
      return copy;
    });
    if (host.commit({ ...room, floorPlan: { ...plan, rooms } })) host.report(`Réseau de ZIA dans « ${target.label} » : ${ZIA_NETWORK_WORDS[next]}.`);
  }

  function render() {
    const room = host.room();
    const plan = room?.floorPlan;
    const key = room ? JSON.stringify([plan?.rooms, storey, host.terminal(), room.entities.length, room.entities.filter(item => item.mechanism?.type === 'speaker' || item.zia).map(item => [item.id, item.position])]) : '';
    if (key === drawn) return;
    drawn = key;
    drawing.replaceChildren();
    if (!room || !plan?.rooms.length) {
      storeySelect.hidden = true;
      drawing.style.display = 'none';
      legend.textContent = 'Ce niveau n’a pas de pièces dessinées : le réseau de ZIA est bon partout. Pour le régler pièce par pièce, tracez-les dans Construire (Outils › Architecture › Pièces).';
      return;
    }
    drawing.style.display = '';
    const storeys = new Set(plan.rooms.map(item => item.storey ?? 0));
    storeySelect.hidden = storeys.size < 2;
    if (!storeys.has(storey)) storey = 0;
    storeySelect.replaceChildren(...[...storeys].sort().map(value => h('option', { value: String(value), textContent: plan.storeys?.[value]?.label ?? (value ? `Étage ${value}` : 'Rez-de-chaussée'), selected: value === storey })));
    const mine = plan.rooms.filter(item => (item.storey ?? 0) === storey);
    const rects = mine.flatMap(item => roomRects(item));
    const minX = Math.min(...rects.map(item => item.x)) - 1;
    const minZ = Math.min(...rects.map(item => item.z)) - 1;
    const maxX = Math.max(...rects.map(item => item.x + item.width)) + 1;
    const maxZ = Math.max(...rects.map(item => item.z + item.depth)) + 1;
    drawing.setAttribute('viewBox', `${minX} ${minZ} ${maxX - minX} ${maxZ - minZ}`);
    for (const item of mine) {
      const network = (item.ziaNetwork ?? 3) as ZiaNetwork;
      const group = svg('g', { class: 'zia-places-room', 'data-zia-place-room': item.id, 'data-network': network, tabindex: 0, role: 'button', 'aria-label': `${item.label} : réseau ${ZIA_NETWORK_WORDS[network]} (clic : changer)` });
      group.append(svg('title', {}, `${item.label} — réseau ${ZIA_NETWORK_WORDS[network]} (clic : changer)`));
      for (const rect of roomRects(item)) group.append(svg('rect', { x: rect.x, y: rect.z, width: rect.width, height: rect.depth, fill: COLOURS[network] }));
      // The name over the network, sized to fit the room.
      const label = item.label.slice(0, 22);
      const size = Math.max(0.25, Math.min(0.7, item.width * 1.7 / Math.max(6, label.length), item.depth / 3));
      const cx = item.x + item.width / 2;
      const cy = item.z + item.depth / 2;
      group.append(svg('text', { x: cx, y: cy - size * 0.2, 'text-anchor': 'middle', 'font-size': size }, label),
        svg('text', { x: cx, y: cy + size * 1.1, 'text-anchor': 'middle', 'font-size': size * 0.9, class: 'zia-places-network' }, network ? `${'▮'.repeat(network)} ${ZIA_NETWORK_WORDS[network]}` : '✕ coupé'));
      group.addEventListener('click', () => setNetwork(item.id));
      group.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setNetwork(item.id); } });
      drawing.append(group);
    }
    // Her supports on this storey (by height, roughly: the storey's floors are 2 to 8 m apart).
    const onStorey = (y: number) => storeys.size < 2 || (storey === 0 ? y < 2.4 : y >= 2.4);
    for (const entity of room.entities) {
      const [x, y, z] = entity.position;
      if (!onStorey(y)) continue;
      const speaker = entity.mechanism?.type === 'speaker' && !entity.soundDecor;
      const screen = entity.zia && isZiaScreenModel(entity.model);
      const terminal = entity.id === host.terminal();
      if (!speaker && !screen && !terminal) continue;
      const reach = speaker ? SPEAKER_REACH : screen ? ZIA_REACH : 0;
      const kind = terminal ? 'terminal' : speaker ? 'speaker' : 'screen';
      const mark = svg('g', { class: `zia-places-${kind}`, 'data-zia-place': entity.id });
      mark.append(svg('title', {}, `${entity.label}${reach ? ` — portée ${reach} m` : ' — terminal de ZIA'}`));
      if (reach) mark.append(svg('circle', { cx: x, cy: z, r: reach, class: 'zia-places-reach' }));
      mark.append(terminal ? svg('rect', { x: x - 0.3, y: z - 0.3, width: 0.6, height: 0.6, class: 'zia-places-dot' }) : svg('circle', { cx: x, cy: z, r: 0.25, class: 'zia-places-dot' }));
      drawing.append(mark);
    }
    legend.textContent = 'Clic sur une pièce : réseau bon → moyen → faible → coupé. ■ terminal · ● écran (3 m) ou haut-parleur (bulle à 8 m sans réseau).';
  }

  return { element, render };
}
