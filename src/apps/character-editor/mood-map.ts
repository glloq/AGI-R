import { modePassages, modesOf, type ModePassage } from '../../content/character-modes';
import { ENDS } from '../../content/character-ends';
import { triggerText } from '../../content/reaction-words';
import type { Entity, Room } from '../../content/room';
import { button, el, hint } from '../dom';

/*
 * « Schéma des humeurs » (docs/238 § 7): its moods one under the other, an arrow by passage, numbered as the
 * lines under it. A mood opens, a passage is changed where it is written. Nothing is drawn that the level has not.
 */
export interface MoodMapHost { mood(name: string): void; /** The inspector of « Construire », on its passages. */ passages(): void; reaction(id: string): void }
const SVG = 'http://www.w3.org/2000/svg';
const svg = (tag: string, attributes: Readonly<Record<string, string | number>>, ...children: Node[]) => {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  node.append(...children);
  return node;
};
/** Of the drawing (px): a mood every `ROW`, its box, and the lanes of the arrows on both sides. */
const WIDTH = 286, ROW = 56, BOX = { width: 126, height: 30 }, LANE = 15;

/** Where a passage goes: from each mood it can leave, down on the right, up on the left; short ones nearest. */
export function lanes(names: readonly string[], passages: readonly Pick<ModePassage, 'from' | 'to'>[]) {
  const wires = passages.flatMap(({ from, to }, index) => (from === to ? [] : [{ index, from: from === undefined ? -1 : names.indexOf(from), to: names.indexOf(to) }])).filter(({ to }) => to >= 0);
  const taken: Record<'left' | 'right', [low: number, high: number][][]> = { left: [], right: [] };
  return [...wires].sort((a, b) => Math.abs(a.to - a.from) - Math.abs(b.to - b.from)).map(wire => {
    // From any mood: a short arrow of its own.
    if (wire.from < 0) return { ...wire, side: 'left' as const, lane: -1 };
    const side = wire.to > wire.from ? 'right' as const : 'left' as const, low = Math.min(wire.from, wire.to), high = Math.max(wire.from, wire.to);
    let lane = taken[side].findIndex(used => used.every(([from, to]) => high <= from || low >= to));
    if (lane < 0) lane = taken[side].push([]) - 1;
    taken[side][lane]!.push([low, high]);
    return { ...wire, side, lane };
  });
}

export function moodMap(entity: Entity, room: Room, shown: string | undefined, host: MoodMapHost): HTMLElement {
  const modes = modesOf(room, entity)!, { passages, others } = modePassages(room, modes.memory), { names } = modes;
  const box = el('section', { className: 'char-map' });
  box.dataset.characterMap = String(passages.length);
  const left = (WIDTH - BOX.width) / 2, right = left + BOX.width, middle = (index: number) => index * ROW + BOX.height / 2 + 4;
  const height = (names.length - 1) * ROW + BOX.height + 8;
  const picture = svg('svg', { viewBox: `0 0 ${WIDTH} ${height}`, role: 'img', 'aria-label': `Humeurs de ${entity.label}` },
    svg('defs', {}, svg('marker', { id: 'char-map-tip', viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, svg('path', { d: 'M0 0 8 4 0 8Z' }))));
  for (const { index, from, to, side, lane } of lanes(names, passages)) {
    const edge = side === 'right' ? right : left, out = side === 'right' ? 1 : -1, y2 = middle(to) + (from < 0 ? 0 : from < to ? -6 : 6);
    const x = edge + out * Math.min(left - 12, 22 + Math.max(0, lane) * LANE);
    const y1 = from < 0 ? y2 : middle(from) + (from < to ? 6 : -6), at = [x, (y1 + y2) / 2] as const;
    const wire = svg('g', { class: 'char-map-way' }, svg('path', { d: from < 0 ? `M${x} ${y2}H${edge + out}` : `M${edge} ${y1}H${x}V${y2}H${edge + out}`, 'marker-end': 'url(#char-map-tip)' }),
      svg('circle', { cx: at[0], cy: at[1], r: 8 }), svg('text', { x: at[0], y: at[1] + 3.5 }, document.createTextNode(String(index + 1))));
    wire.setAttribute('data-character-map-way', `${from < 0 ? '' : names[from]}>${names[to]}`);
    picture.append(wire);
  }
  names.forEach((name, index) => {
    const end = entity.modeTraits?.[name]?.out;
    const node = svg('g', { class: `char-map-mood${name === shown ? ' is-shown' : ''}${end ? ' is-out' : ''}`, tabindex: 0, role: 'button', 'aria-label': `Ouvrir « ${name} »` },
      svg('rect', { x: left, y: middle(index) - BOX.height / 2, width: BOX.width, height: BOX.height, rx: 8 }),
      svg('text', { x: WIDTH / 2, y: middle(index) + 4 }, document.createTextNode(`${name === modes.start ? '▸ ' : ''}${name.length > 17 ? `${name.slice(0, 16)}…` : name}`)));
    node.append(svg('title', {}, document.createTextNode(`${name}${name === modes.start ? ' : il commence ainsi' : ''}${end ? ` (${ENDS[end].label.toLowerCase()})` : ''}`)));
    node.setAttribute('data-character-map-mood', name);
    node.addEventListener('click', () => host.mood(name));
    node.addEventListener('keydown', event => { const { key } = event as KeyboardEvent; if (key === 'Enter' || key === ' ') { event.preventDefault(); host.mood(name); } });
    picture.append(node);
  });
  const list = el('ol', { className: 'char-map-list' }, ...passages.map(({ from, to, when, reaction }) => {
    const words = 'after' in when ? `au bout de ${String(when.after).replace('.', ',')} s` : triggerText(room, when).replace(`« ${entity.label} » `, 'quand il ');
    const line = button(`${from ?? 'Toutes'} → ${to} : ${words}`, () => host.passages(), 'Régler ce passage dans Construire');
    line.className = 'link-button';
    line.dataset.characterMapPassage = reaction.id;
    return el('li', {}, line);
  }));
  // Shut in: nothing leads there, or out of there.
  const lost = names.filter(name => name !== modes.start && !passages.some(({ to }) => to === name)), written = others.map(reaction => {
    const line = button(`« ${reaction.label} »`, () => host.reaction(reaction.id), 'Une réaction d’Orchestrer change aussi son humeur');
    line.className = 'link-button';
    return line;
  });
  box.append(el('h2', {}, 'Schéma de ses humeurs'), picture as unknown as HTMLElement, hint('▸ : il commence ainsi. Un clic sur une humeur l’ouvre.'), list,
    ...(lost.length && !others.length ? [hint(`Rien n’amène encore à ${lost.map(name => `« ${name} »`).join(', ')}.`)] : []),
    ...(written.length ? [el('p', { className: 'char-sub' }, 'Aussi changées par'), ...written] : []));
  return box;
}
