import { aiCast } from '../../content/ai-cast';
import { NODE_FAMILIES } from '../../content/dialogue-edit';
import { type ZiaKeyword, type ZiaKeywords, type ZiaWordFamily } from '../../content/zia-keywords';
import { h } from './dom';

/**
 * « Quand le joueur écrit », en nœuds (lot ZIA-NOEUDS-6, docs/108 § 4): ZIA's keywords drawn as a
 * conversation. One start node, « Le joueur écrit » (violet: a written answer), fans out to one node
 * per keyword (the words or families she listens for, then her answer, in the text colour); a keyword
 * that sends a message ends on a violet tag; « juste après » (ZA-7) is a dashed arrow from the keyword
 * it follows; « autre chose » leads to her answer when nothing fits. A click on a node shows its card
 * below, where it is set. Same data and runtime as before (room.ziaKeywords): only the view changes.
 */

const ROW = 34;
const TOP = 10;
const START = { x: 8, w: 130 };
const ENTRY = { x: 190, w: 300 };
const SEND = { x: 520, w: 150 };
const WIDTH = 690;

const svg = <K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number> = {}) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
};

const SHORT = { all: 'tous', order: 'dans l’ordre', code: 'code' } as const;

const clip = (text: string, size: number) => (text.length > size ? `${text.slice(0, size - 1)}…` : text);

/** What the player must write, in a few words. */
export function keywordHeard(entry: ZiaKeyword, families: readonly ZiaWordFamily[]) {
  if (entry.match === 'anything') return 'n’importe quoi';
  const names = (entry.families ?? []).map(id => `#${families.find(family => family.id === id)?.label ?? id}`);
  const words = entry.match === 'code' ? entry.words.map(word => `« ${word} »`) : entry.words;
  const how = entry.match && entry.match !== 'any' ? `${SHORT[entry.match]} : ` : '';
  return `${how}${[...words, ...names].join(', ')}`;
}

/** Her answer, in a few words. */
export function keywordAnswer(entry: ZiaKeyword) {
  return entry.text ?? entry.replies?.[0] ?? (entry.say ? `réplique « ${entry.say} »` : '');
}

export function renderKeywordMap(current: ZiaKeywords, families: readonly ZiaWordFamily[], pick: (id: string | undefined) => void) {
  const entries = current.entries;
  const rows = entries.length + 1;
  const height = TOP * 2 + rows * ROW;
  const map = svg('svg', { viewBox: `0 0 ${WIDTH} ${height}`, width: WIDTH, height, role: 'img' });
  map.setAttribute('aria-label', 'Quand le joueur écrit : les mots-clés de ZIA en nœuds');
  const ink = aiCast.zia.ink;
  const written = NODE_FAMILIES.written.colour;
  const text = NODE_FAMILIES.text.colour;
  // The start stays at the top, in view, the keywords under it.
  const middle = TOP + 4 + (ROW - 8) / 2;
  const rowY = (index: number) => TOP + index * ROW + 4;
  const edges = svg('g', { class: 'kw-map-edges' });
  const nodes = svg('g');
  map.append(edges, nodes);

  const node = (x: number, y: number, w: number, colour: string, title: string, line: string, data: Record<string, string>) => {
    const group = svg('g', { class: 'kw-map-node', transform: `translate(${x} ${y})` });
    for (const [key, value] of Object.entries(data)) group.setAttribute(`data-${key}`, value);
    const box = svg('rect', { width: w, height: ROW - 8, rx: 5 });
    const band = svg('rect', { width: 5, height: ROW - 8, rx: 2 });
    band.style.fill = colour;
    const head = svg('text', { x: 11, y: 11, class: 'kw-map-title' });
    head.textContent = clip(title, Math.floor(w / 6));
    const body = svg('text', { x: 11, y: 22 });
    body.textContent = clip(line, Math.floor(w / 5.6));
    const tip = svg('title');
    tip.textContent = `${title} — ${line}`;
    group.append(tip, box, band, head, body);
    nodes.append(group);
    return group;
  };
  const curve = (x1: number, y1: number, x2: number, y2: number, dashed = false) => {
    const path = svg('path', { d: `M${x1} ${y1} C${x1 + 40} ${y1} ${x2 - 40} ${y2} ${x2} ${y2}` });
    if (dashed) path.setAttribute('class', 'kw-map-after');
    edges.append(path);
  };

  const start = node(START.x, middle - (ROW - 8) / 2, START.w, written, 'Le joueur écrit', 'au téléphone de ZIA', { 'kw-map-start': '' });
  start.querySelector('rect')!.style.stroke = ink;
  entries.forEach((entry, index) => {
    const y = rowY(index);
    const group = node(ENTRY.x, y, ENTRY.w, entry.match === 'code' ? written : text, keywordHeard(entry, families), `ZIA : ${keywordAnswer(entry)}`, { 'kw-map-entry': entry.id });
    group.addEventListener('click', () => pick(entry.id));
    if (entry.after) {
      // ZA-7: only right after another keyword answered: dashed, from that keyword.
      const from = entries.findIndex(item => item.id === entry.after);
      if (from >= 0) {
        const fy = rowY(from) + (ROW - 8) / 2;
        const path = svg('path', { d: `M${ENTRY.x + 20} ${fy + (ROW - 8) / 2} C${ENTRY.x - 30} ${fy + 20} ${ENTRY.x - 30} ${y + (ROW - 8) / 2 - 10} ${ENTRY.x} ${y + (ROW - 8) / 2}`, class: 'kw-map-after' });
        edges.append(path);
      }
    } else curve(START.x + START.w, middle, ENTRY.x, y + (ROW - 8) / 2);
    if (entry.send) {
      const tag = node(SEND.x, y, SEND.w, written, 'envoie à Orchestrer', entry.send, { 'kw-map-send': entry.id });
      tag.addEventListener('click', () => pick(entry.id));
      curve(ENTRY.x + ENTRY.w, y + (ROW - 8) / 2, SEND.x, y + (ROW - 8) / 2);
    }
  });
  const y = rowY(entries.length);
  const other = node(ENTRY.x, y, ENTRY.w, NODE_FAMILIES.control.colour, 'autre chose', `ZIA : ${current.fallback ?? 'Je n’ai pas compris…'}`, { 'kw-map-other': '' });
  other.addEventListener('click', () => pick(undefined));
  curve(START.x + START.w, middle, ENTRY.x, y + (ROW - 8) / 2, true);
  return h('div', { className: 'kw-map', dataset: { kwMap: '' } }, map);
}
