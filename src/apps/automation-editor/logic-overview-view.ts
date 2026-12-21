import type { LogicOverview } from '../../content/logic-overview';
import { button, el } from './reaction-dom';

/**
 * « Vue d'ensemble » (ORCH-G6, docs/131): the plan of the rooms, storey by storey; each room says
 * how many chains stand in it and how much logic its objects carry; arrows show what goes from one
 * room to another. Under the plan, the puzzles and the author's sheets. A click opens the sheet.
 */
export interface OverviewHost {
  piece(id: string): void;
  topic(name: string): void;
  sheet(id: string): void;
}
export interface OverviewCards {
  readonly topics: readonly { name: string; count: number }[];
  readonly sheets: readonly { id: string; label: string; count: number }[];
}

const STOREY_GAP = 40;
const storeyName = (storey: number) => storey ? `Étage ${storey}` : 'Rez-de-chaussée';
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

export function mountOverview(root: HTMLElement, host: OverviewHost) {
  const box = el('div', { class: 'logic-overview', 'data-logic-overview': '', hidden: '' });
  root.append(box);

  function draw(overview: LogicOverview, cards: OverviewCards) {
    box.replaceChildren();
    if (!overview.rooms.length) box.append(el('p', { class: 'overview-empty', text: 'Ce niveau n’a pas de plan de pièces : ouvrez « Tout le niveau » ou une énigme.' }));
    else box.append(plan(overview));
    const parts = el('div', { class: 'overview-cards' });
    if (overview.elsewhere) parts.append(el('p', { class: 'overview-note', text: `${plural(overview.elsewhere, 'chaîne')} hors des pièces (début du niveau, IA, énigmes) : voir les énigmes ou « Tout le niveau ».` }));
    if (cards.topics.length) {
      parts.append(el('h4', { text: 'Énigmes' }));
      const row = el('div', { class: 'overview-row' });
      for (const topic of cards.topics) row.append(button(`${topic.name} · ${topic.count}`, { 'data-overview-topic': topic.name, title: `Ouvrir la feuille de l’énigme « ${topic.name} »` }, () => host.topic(topic.name)));
      parts.append(row);
    }
    if (cards.sheets.length) {
      parts.append(el('h4', { text: 'Feuilles' }));
      const row = el('div', { class: 'overview-row' });
      for (const sheet of cards.sheets) row.append(button(`${sheet.label} · ${sheet.count}`, { 'data-overview-sheet': sheet.id, title: `Ouvrir la feuille « ${sheet.label} »` }, () => host.sheet(sheet.id)));
      parts.append(row);
    }
    box.append(parts);
  }

  /** The storeys side by side, each at the same scale so the rooms keep their sizes. */
  function plan(overview: LogicOverview) {
    const wrap = el('div', { class: 'overview-plan' });
    const width = Math.max(320, (box.clientWidth || 900) - 32);
    const spans = overview.storeys.map(storey => {
      const rooms = overview.rooms.filter(item => item.storey === storey);
      const x0 = Math.min(...rooms.map(item => item.x)), z0 = Math.min(...rooms.map(item => item.z));
      const x1 = Math.max(...rooms.map(item => item.x + item.width)), z1 = Math.max(...rooms.map(item => item.z + item.depth));
      return { storey, x0, z0, w: x1 - x0, d: z1 - z0 };
    });
    const total = spans.reduce((sum, item) => sum + item.w, 0);
    const scale = Math.max(8, Math.min(40, (width - STOREY_GAP * (spans.length - 1)) / Math.max(1, total)));
    const centres = new Map<string, [number, number]>();
    let left = 0;
    let height = 0;
    for (const span of spans) {
      const title = el('span', { class: 'overview-storey', text: storeyName(span.storey) });
      title.style.left = `${left}px`;
      wrap.append(title);
      for (const room of overview.rooms.filter(item => item.storey === span.storey)) {
        const x = left + (room.x - span.x0) * scale, y = 22 + (room.z - span.z0) * scale;
        const w = room.width * scale, h = room.depth * scale;
        const words = [room.chains ? `⚡ ${plural(room.chains, 'chaîne')}` : 'aucune chaîne', ...(room.builtin ? [`⚙ ${room.builtin} intégré${room.builtin > 1 ? 's' : ''}`] : []), ...(room.off ? [`${room.off} coupée${room.off > 1 ? 's' : ''}`] : [])];
        const item = button('', { class: 'overview-room', 'data-overview-piece': room.id, title: `Ouvrir la feuille de « ${room.label} »` }, () => host.piece(room.id));
        item.append(el('strong', { text: room.label }), ...words.map(text => el('span', { text })));
        if (!room.chains && !room.builtin) item.dataset.empty = '';
        Object.assign(item.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
        wrap.append(item);
        centres.set(room.id, [x + w / 2, y + h / 2]);
      }
      left += span.w * scale + STOREY_GAP;
      height = Math.max(height, 22 + span.d * scale);
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('overview-arrows');
    svg.setAttribute('width', String(left));
    svg.setAttribute('height', String(height));
    const defs = document.createElementNS(svg.namespaceURI, 'defs');
    defs.innerHTML = '<marker id="overview-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#d3b3f0"/></marker>';
    svg.append(defs);
    for (const arrow of overview.arrows) {
      const a = centres.get(arrow.from), b = centres.get(arrow.to);
      if (!a || !b) continue;
      // A small bend, so two arrows between the same rooms (there and back) do not overlap.
      const mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * 0.15, my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * 0.15;
      const path = document.createElementNS(svg.namespaceURI, 'path');
      path.setAttribute('d', `M${a[0]},${a[1]} Q${mx},${my} ${b[0]},${b[1]}`);
      path.setAttribute('marker-end', 'url(#overview-head)');
      path.setAttribute('data-overview-arrow', `${arrow.from}>${arrow.to}`);
      const title = document.createElementNS(svg.namespaceURI, 'title');
      title.textContent = arrow.via.join(', ');
      path.append(title);
      svg.append(path);
    }
    wrap.prepend(svg);
    wrap.style.width = `${left}px`;
    wrap.style.height = `${height + 8}px`;
    return wrap;
  }

  return {
    draw,
    set shown(on: boolean) { box.hidden = !on; },
  };
}
