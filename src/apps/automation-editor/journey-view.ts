import type { JourneyEnd, JourneyGate, JourneyRoom, JourneySource, LevelJourney } from '../../content/level-journey';
import { button, el } from './reaction-dom';
import './journey-view.css';

/**
 * « Parcours du joueur » (docs/230): the rooms from left to right in the order R-01 may enter them.
 * A step is everything he visits without opening anything more. Each room says which door leads to
 * it and what opens that door; a room he never enters says why. Nothing is written.
 */
export interface JourneyHost {
  /** The room's own sheet of logic. */
  piece(id: string): void;
  choose(entity: string): void;
  /** Objects lit in the 3D view: doors, and what opens them; nothing lit when both are empty. */
  light(doors: readonly string[], openers: readonly string[]): void;
}
/** What opens a door is named up to here; the rest is counted, and listed on hover. */
const NAMED = 3;
const SVG = 'http://www.w3.org/2000/svg';

/** « Porte industrielle · Accueil / Salle rouge »: the rooms are already drawn. */
const short = (label: string) => label.split(' · ')[0]!;
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

export function mountJourney(root: HTMLElement, host: JourneyHost) {
  const box = el('div', { class: 'journey', 'data-logic-journey': '', hidden: '' });
  root.append(box);
  let names: ReadonlyMap<string, string> = new Map();

  function lit(node: HTMLElement, doors: readonly string[], openers: readonly string[]) {
    const on = () => host.light(doors, openers), off = () => host.light([], []);
    node.addEventListener('pointerenter', on);
    node.addEventListener('focus', on);
    node.addEventListener('pointerleave', off);
    node.addEventListener('blur', off);
    return node;
  }
  const objects = (list: readonly JourneySource[]) => list.filter(item => item.kind === 'object').map(item => item.id);

  function source(item: JourneySource, title?: string) {
    const where = item.room !== undefined ? names.get(item.room) : undefined;
    if (item.kind !== 'object') return el('span', { class: 'journey-source', 'data-kind': item.kind, title: title ?? '' }, item.kind === 'talk' ? `conversation « ${item.label} »` : item.label);
    return lit(button(item.label, { class: 'journey-source', 'data-journey-source': item.id, title: title ?? `Choisir « ${item.label} »${where ? `, dans « ${where} »` : ''}` }, () => host.choose(item.id)), [], [item.id]);
  }
  function sources(list: readonly JourneySource[], titleOf?: (item: JourneySource) => string) {
    const more = list.slice(NAMED);
    return [...list.slice(0, NAMED).map(item => source(item, titleOf?.(item))), ...more.length ? [el('small', { title: more.map(item => item.label).join('\n'), text: `+ ${plural(more.length, 'autre')}` })] : []];
  }
  /** A door on the way in: its name, then what opens it or why nothing does. */
  function gate(item: JourneyGate) {
    const stays = item.step === undefined;
    const row = el('div', { class: 'journey-gate', 'data-journey-gate': item.entity, ...(stays ? { 'data-stuck': '' } : {}) },
      lit(button(`${stays ? '✕' : '🔒'} ${short(item.label)}`, { class: 'journey-door', title: `${item.label}\nChoisir cette porte` }, () => host.choose(item.entity)), [item.entity], objects(item.lost ?? item.by)));
    if (stays) row.append(el('p', { text: `Ne s’ouvre jamais : ${item.why ?? 'rien ne l’ouvre'}.` }), ...sources(item.lost ?? []));
    else if (item.by.length) row.append(el('small', { text: 's’ouvre avec' }), ...sources(item.by));
    return row;
  }
  function end(item: JourneyEnd) {
    return el('div', { class: 'journey-end', 'data-journey-end': item.entity, ...(item.step === undefined ? { 'data-stuck': '' } : {}) },
      lit(button(`🏁 ${item.label}`, { class: 'journey-door', title: 'Choisir cette fin' }, () => host.choose(item.entity)), [item.entity], []),
      ...item.step === undefined && !item.gates.some(gate => gate.step === undefined) ? [el('p', { text: 'Hors d’atteinte.' })] : [],
      ...item.gates.filter(gate => gate.entity !== item.entity).map(gate),
      ...item.gates.filter(gate => gate.entity === item.entity).flatMap(lock => lock.step === undefined ? [el('p', { text: `Ne s’ouvre jamais : ${lock.why ?? 'rien ne la déverrouille'}.` }), ...sources(lock.lost ?? [])] : lock.by.length ? [el('small', { text: 's’ouvre avec' }), ...sources(lock.by)] : []));
  }
  function card(item: JourneyRoom, ends: readonly JourneyEnd[]) {
    const from = item.way && names.get(item.way.from);
    return el('article', { class: 'journey-room', 'data-journey-room': item.id, ...(item.step === undefined ? { 'data-stuck': '' } : { 'data-journey-step': String(item.step) }) },
      button(item.label, { class: 'journey-name', title: `Ouvrir la logique de « ${item.label} »` }, () => host.piece(item.id)),
      el('small', { text: item.way ? `${item.way.words} depuis « ${from ?? item.way.from} »` : item.step === undefined ? 'Aucun passage n’y mène' : 'Départ de R-01' }),
      ...item.way?.gates.map(gate) ?? [],
      ...item.uses.length ? [el('div', { class: 'journey-uses' }, el('small', { text: 'Ici, pour ouvrir ailleurs' }), ...sources(item.uses.map(use => use.source), one => {
        const use = item.uses.find(other => other.source.id === one.id);
        return `Sert à ouvrir : ${use?.opens.join(', ') ?? ''}`;
      }))] : [],
      ...ends.map(end));
  }

  function draw(journey: LevelJourney | undefined) {
    box.replaceChildren();
    if (!journey) { box.append(el('p', { class: 'overview-empty', text: 'Le parcours se lit sur les pièces : tracez-en avec Construire › Outils › Architecture › Pièces. R-01 doit partir de l’une d’elles.' })); return; }
    names = new Map(journey.rooms.map(item => [item.id, item.label]));
    const never = journey.rooms.filter(item => item.step === undefined);
    const endings = journey.ends.map(item => item.step).filter((step): step is number => step !== undefined);
    const summary = [plural(journey.rooms.length - never.length, 'pièce'), plural(journey.steps, 'étape'),
      journey.ends.length ? endings.length ? `fin possible à l’étape ${Math.min(...endings)}` : 'aucune fin atteinte' : 'pas de point « Fin du niveau »'];
    box.append(el('p', { class: 'journey-summary', 'data-journey-summary': '' }, el('strong', { text: summary.join(' · ') }),
      ...never.length ? [' · ', el('strong', { class: 'journey-bad', text: `${plural(never.length, 'pièce')} jamais atteinte${never.length > 1 ? 's' : ''}` })] : []));
    box.append(el('p', { class: 'overview-note', text: 'Une étape regroupe tout ce que R-01 visite sans rien ouvrir de plus. Le schéma dit ce qui est possible : il ne vérifie ni la taille de R-01, ni un saut, ni un code à trouver.' }));

    // One column for each room crossed inside a step, the steps side by side.
    const map = el('div', { class: 'journey-map' });
    const cards = new Map<string, HTMLElement>();
    const groups = [...Array.from({ length: journey.steps }, (_, index) => index + 1), ...(never.length ? [undefined] : [])];
    for (const step of groups) {
      const rooms = journey.rooms.filter(item => item.step === step);
      const ends = journey.ends.filter(item => item.step === step && !rooms.some(other => other.id === item.room));
      const group = el('section', { class: 'journey-step', 'data-journey-group': String(step ?? 'never') }, el('h4', { text: step === undefined ? 'Jamais atteintes' : step === 1 ? 'Étape 1 · dès le départ' : `Étape ${step}` }));
      const columns = el('div', { class: 'journey-columns' });
      const depths = [...new Set(rooms.map(item => item.depth))].sort((a, b) => a - b);
      for (const depth of depths) {
        const column = el('div', { class: 'journey-column' });
        for (const item of rooms.filter(other => other.depth === depth)) {
          const made = card(item, journey.ends.filter(one => one.room === item.id && (one.step === step || (one.step === undefined && item.step !== undefined))));
          cards.set(item.id, made);
          column.append(made);
        }
        columns.append(column);
      }
      // An end that opens later than its room, or that stands in none.
      if (ends.length) columns.append(el('div', { class: 'journey-column' }, ...ends.map(item => {
        const made = el('article', { class: 'journey-room', 'data-journey-late-end': item.entity }, ...item.room !== undefined ? [el('small', { text: `dans « ${names.get(item.room)} »` })] : [], end(item));
        cards.set('end:' + item.entity, made);
        return made;
      })));
      group.append(columns);
      map.append(group);
    }
    box.append(map);
    arrows(map, cards, journey);
  }

  /** The ways between the cards, once they stand where they are. */
  function arrows(map: HTMLElement, cards: ReadonlyMap<string, HTMLElement>, journey: LevelJourney) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.classList.add('journey-arrows');
    const frame = map.getBoundingClientRect();
    svg.setAttribute('width', String(map.scrollWidth));
    svg.setAttribute('height', String(map.scrollHeight));
    const columns = [...cards.values()].map(node => node.getBoundingClientRect().left);
    const lane = Math.min(...[...cards.values()].map(node => node.getBoundingClientRect().top)) - frame.top - 9;
    const add = (from: string, to: string, kind: string, words: string) => {
      const [a, b] = [cards.get(from), cards.get(to)].map(node => node?.getBoundingClientRect());
      if (!a || !b) return;
      // Left to right whatever the way is: the first card is the one further left.
      const [left, right] = a.left <= b.left ? [a, b] : [b, a];
      const y1 = left.top - frame.top + 18, y2 = right.top - frame.top + 18;
      const x1 = left.right - frame.left, x2 = right.left - frame.left;
      const back = left.left - frame.left;
      const crossed = x2 > x1 && columns.some(x => x > left.left + 1 && x < right.left - 1);
      const line = x2 <= x1 ? `M${back},${y1} C${back - 24},${y1} ${back - 24},${y2} ${back},${y2}` // One above the other.
        : crossed ? `M${x1},${y1} H${x1 + 12} V${kind === 'other' ? lane + 4 : lane} H${x2 - 12} V${y2} H${x2}` // Over the cards between them.
          : `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('d', line);
      path.dataset.kind = kind;
      path.setAttribute('data-journey-arrow', `${from}>${to}`);
      const title = document.createElementNS(SVG, 'title');
      title.textContent = words;
      path.append(title);
      svg.append(path);
    };
    const kindOf = (gates: readonly JourneyGate[]) => gates.some(item => item.step === undefined) ? 'stuck' : gates.length ? 'gate' : 'free';
    for (const item of journey.others) add(item.from, item.to, 'other', `Autre ${item.words}${item.gates.length ? ` : ${item.gates.map(one => one.label).join(', ')}` : ''}`);
    for (const item of journey.rooms) if (item.way) add(item.way.from, item.id, kindOf(item.way.gates), item.way.gates.map(one => one.label).join(', ') || item.way.words);
    for (const item of journey.ends) if (item.room !== undefined && cards.has('end:' + item.entity)) add(item.room, 'end:' + item.entity, 'gate', item.label);
    map.prepend(svg);
  }

  return {
    draw,
    set shown(on: boolean) { box.hidden = !on; },
  };
}
