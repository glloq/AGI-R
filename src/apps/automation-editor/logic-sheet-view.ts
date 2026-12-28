import { SHEET_NODE, type SheetGraph } from '../../content/logic-sheet';
import { onNodeHover } from './node-hover';
import { button, el } from './reaction-dom';

/**
 * The canvas of a sheet of logic (ORCH-G3, docs/131): the nodes of `sheetGraph` on a plane that
 * pans and zooms like the graph of the ZIA tab (drag the background, the wheel, − % + at the bottom
 * right, F to see all, 0 for full size). A node can be dragged; « Ranger » puts every node back in
 * its column. A click opens the chain's card at the right, two clicks its window « Quand / Faire ».
 */
export interface SheetCanvasHost {
  /** The card of a chain (`reaction:<id>` or `rule:<to>/<input>`). */
  open(chain: string): void;
  /** ORCH-G4: a door followed: the sheet of `chain` opens on it (a dialogue opens the ZIA tab). */
  go(chain: string): void;
  /** Where `chain` lives, for the door's words (« Étage de ZIA », « ZIA »…). */
  where(chain: string): string;
  /**
   * ORCH-G5: the palette of the sheet: a new chain (« Quand… ») or a calculation ready to set
   * (compteur, ET, minuterie, clignoteur), made as real reactions and memories. Without it, none.
   */
  readonly palette?: readonly SheetPaletteItem[] | undefined;
  make?(what: string): void;
  /** LOGIQUE-1 (docs/163): an object of a production line chosen, its settings at the right. */
  choose?(entity: string): void;
  /** ORCH-ÉCLAIR: the chain, or the objects of a production line, under the pointer; none: no longer any. */
  light?(node?: SheetLit): void;
}
export type SheetLit = { readonly chain: string } | { readonly key: string; readonly entities: readonly string[] };
export interface SheetPaletteItem { readonly what: string; readonly label: string; readonly title: string }
const CALC_MARKS: Readonly<Record<string, [string, string]>> = {
  and: ['ET', 'Toutes les conditions'], or: ['OU', 'Au moins une condition'], 'at-least': ['≥', 'Un nombre de conditions'],
  count: ['Σ', 'Un compteur (une mémoire qui compte)'], timer: ['⏱', 'Une minuterie (une attente)'],
};

/** Where the author has moved nodes and how each sheet is framed, kept while the Lab is open. */
const moved = new Map<string, Map<string, [number, number]>>();
const frames = new Map<string, { pan: [number, number]; scale: number }>();
const KIND_ICONS: Readonly<Record<string, string>> = { when: '⚡', if: '◇', do: '▶', while: '═', keep: '▶',
  run: '⏻', source: '⤓', merge: '⑃', station: '⚙', arm: '⤴', place: '▭', vehicle: '⛟', exit: '⤒', stock: '≣', signal: '◉', door: '▯' };

export function mountSheetCanvas(root: HTMLElement, host: SheetCanvasHost) {
  const canvas = el('div', { class: 'sheet-canvas', 'data-sheet-canvas': '', tabindex: '0', role: 'application',
    'aria-label': 'Feuille de logique : chaque chaîne se lit de gauche à droite, Quand, Seulement si, Faire. Glisser le fond pour se déplacer, molette pour zoomer, F pour tout voir, 0 pour la taille réelle' });
  const plane = el('div', { class: 'sheet-plane' });
  const wires = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  wires.classList.add('sheet-wires');
  wires.setAttribute('aria-hidden', 'true');
  plane.append(wires);
  const empty = el('p', { class: 'sheet-empty', 'data-sheet-empty': '', hidden: '' });
  const zoomLabel = button('100 %', { class: 'sheet-zoom-value', 'data-sheet-zoom': '', title: 'Taille réelle (touche 0)' }, () => zoomAt(1 / frame.scale));
  const tools = el('div', { class: 'sheet-tools', role: 'group', 'aria-label': 'Vue de la feuille' },
    button('Ranger', { 'data-sheet-tidy': '', title: 'Remettre chaque nœud dans sa colonne' }, () => { moved.delete(key); draw(graph, key, extra); }),
    button('Tout voir', { 'data-sheet-fit': '', title: 'Toute la feuille à l’écran (touche F)' }, () => fit()),
    button('−', { 'data-sheet-zoom-out': '', title: 'Dézoomer (touche -)' }, () => zoomAt(1 / 1.2)), zoomLabel,
    button('+', { 'data-sheet-zoom-in': '', title: 'Zoomer (touche +)' }, () => zoomAt(1.2)));
  const columns = el('div', { class: 'sheet-columns', 'aria-hidden': 'true' });
  for (const [index, word] of ['Quand…', 'Seulement si', 'Faire…'].entries()) {
    const head = el('span', { text: word });
    head.dataset.column = String(index);
    columns.append(head);
  }
  const palette = el('div', { class: 'sheet-palette', 'data-sheet-palette': '', role: 'group', 'aria-label': 'Ajouter à la feuille' });
  for (const item of host.palette ?? []) palette.append(button(item.label, { 'data-sheet-make': item.what, title: item.title }, () => host.make?.(item.what)));
  palette.hidden = !host.palette?.length;
  const legend = el('p', { class: 'sheet-line-legend', 'data-sheet-line-legend': '', hidden: '' });
  for (const [kind, text] of [['parts', 'pièces'], ['pallets', 'palettes vides'], ['signal', 'signal']] as const) legend.append(el('span', { 'data-kind': kind, text }));
  canvas.append(plane, columns, empty, tools, palette, legend);
  root.append(canvas);
  let graph: SheetGraph = { nodes: [], edges: [], chains: 0 };
  let key = '';
  let extra: HTMLElement | undefined;
  let frame = { pan: [24, 34] as [number, number], scale: 1 };
  const boxes = new Map<string, HTMLElement>();
  const titles: HTMLElement[] = [];

  function apply() {
    plane.style.transform = `translate(${frame.pan[0]}px, ${frame.pan[1]}px) scale(${frame.scale})`;
    zoomLabel.textContent = `${Math.round(frame.scale * 100)} %`;
    // The column titles follow the plane horizontally, stay at the top.
    for (const head of columns.children as HTMLCollectionOf<HTMLElement>) {
      const column = Number(head.dataset.column);
      head.style.left = `${frame.pan[0] + column * (SHEET_NODE.width + SHEET_NODE.gapX) * frame.scale}px`;
      head.style.width = `${SHEET_NODE.width * frame.scale}px`;
    }
    frames.set(key, frame);
  }
  function zoomAt(factor: number, cx = canvas.clientWidth / 2, cy = canvas.clientHeight / 2) {
    const scale = Math.min(2, Math.max(0.3, frame.scale * factor));
    const [gx, gy] = [(cx - frame.pan[0]) / frame.scale, (cy - frame.pan[1]) / frame.scale];
    frame = { scale, pan: [cx - gx * scale, cy - gy * scale] };
    apply();
  }
  /** `readable`: on opening, never smaller than 85 % (greg, ZUX-1: tiny nodes are unreadable); the rest a drag away. */
  function fit(readable = false) {
    const width = plane.scrollWidth || 1, height = plane.scrollHeight || 1;
    const fits = Math.min(1, Math.max(0.3, Math.min((canvas.clientWidth - 48) / width, (canvas.clientHeight - 60) / height)));
    const scale = readable ? Math.max(0.85, fits) : fits;
    frame = { scale, pan: [24, 34] };
    apply();
  }
  function wire() {
    const paths: string[] = [];
    let width = 0, height = 0;
    for (const box of boxes.values()) {
      width = Math.max(width, box.offsetLeft + box.offsetWidth);
      height = Math.max(height, box.offsetTop + box.offsetHeight);
    }
    for (const edge of graph.edges) {
      const a = boxes.get(edge.from), b = boxes.get(edge.to);
      if (!a || !b) continue;
      if (graph.heads && b.offsetTop > a.offsetTop + a.offsetHeight) {
        // On to the next row: down from the node, back along the gap between the rows, into the next one.
        const ax = a.offsetLeft + a.offsetWidth / 2, ay = a.offsetTop + a.offsetHeight, bx = b.offsetLeft + b.offsetWidth / 2, by = b.offsetTop, my = by - 14;
        paths.push(`<path data-kind="${edge.kind}" d="M${ax} ${ay} V${my} H${bx} V${by}"/>`);
        continue;
      }
      const x1 = a.offsetLeft + a.offsetWidth, y1 = a.offsetTop + Math.min(22, a.offsetHeight / 2);
      const x2 = b.offsetLeft, y2 = b.offsetTop + Math.min(22, b.offsetHeight / 2);
      const dx = graph.heads ? Math.abs(x2 - x1) / 2 : Math.max(36, Math.abs(x2 - x1) / 2);
      paths.push(`<path data-kind="${edge.kind}" d="M${x1} ${y1} C${x1 + dx} ${y1},${x2 - dx} ${y2},${x2} ${y2}"/>`);
    }
    wires.setAttribute('width', String(width + 40));
    wires.setAttribute('height', String(height + 40));
    wires.innerHTML = paths.join('');
    plane.style.width = `${width + 40}px`;
    plane.style.height = `${height + 40}px`;
  }

  // Panning: drag the background; the wheel zooms where the pointer is.
  let panning: { x: number; y: number; pan: [number, number] } | undefined;
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('.sheet-node, .sheet-tools, .sheet-palette, .sheet-builtin')) return;
    panning = { x: event.clientX, y: event.clientY, pan: [...frame.pan] as [number, number] };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!panning) return;
    frame = { ...frame, pan: [panning.pan[0] + event.clientX - panning.x, panning.pan[1] + event.clientY - panning.y] };
    apply();
  });
  const stopPan = () => { panning = undefined; };
  canvas.addEventListener('pointerup', stopPan);
  canvas.addEventListener('pointercancel', stopPan);
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const box = canvas.getBoundingClientRect();
    zoomAt(event.deltaY < 0 ? 1.12 : 1 / 1.12, event.clientX - box.left, event.clientY - box.top);
  }, { passive: false });
  canvas.addEventListener('keydown', event => {
    if ((event.target as HTMLElement).closest('input, select, textarea')) return;
    if (event.key === 'f' || event.key === 'F') fit();
    else if (event.key === '+' || event.key === '=') zoomAt(1.2);
    else if (event.key === '-') zoomAt(1 / 1.2);
    else if (event.key === '0') zoomAt(1 / frame.scale);
    else return;
    event.preventDefault();
  });

  /** What a node stands for: its chain, or the objects of its step; a chip in it, what that chip leads to. */
  function litBy(target?: Element): SheetLit | undefined {
    const chip = target?.closest<HTMLElement>('[data-sheet-chip]')?.dataset.sheetChip;
    const own = target?.closest<HTMLElement>('.sheet-node')?.dataset.sheetNode;
    const node = graph.nodes.find(item => item.id === chip) ?? graph.nodes.find(item => item.id === own);
    if (!node) return undefined;
    const member = chip ? node.members?.find(item => (item.entity ?? item.chain) === chip) : undefined;
    if (member?.chain) return { chain: member.chain };
    const entities = member?.entity ? [member.entity] : [node.entity, ...(node.members ?? []).map(item => item.entity)].filter(id => id !== undefined);
    return entities.length ? { key: member ? `object:${chip}` : node.id, entities } : { chain: node.chain };
  }
  onNodeHover(canvas, target => host.light?.(litBy(target)));

  /** A node: a click opens its chain; dragged more than 4 px, it moves (and keeps its place). */
  function nodeBox(node: SheetGraph['nodes'][number]) {
    const box = button('', { class: 'sheet-node', 'data-sheet-node': node.id, 'data-kind': node.kind, 'data-mixed-line': node.chain,
      title: node.lines.join('\n'), ...(node.entity ? { 'data-entity': node.entity } : {}) });
    if (node.off) box.dataset.off = '';
    const head = el('small', { text: `${KIND_ICONS[node.kind] ?? ''} ${node.title}` });
    // ORCH-G5: the calculation the node does, as a mark at the right of its title.
    const mark = node.calc ? CALC_MARKS[node.calc] : undefined;
    if (mark) {
      box.dataset.calc = node.calc!;
      head.append(el('b', { class: 'sheet-calc', 'data-sheet-calc': node.calc!, title: mark[1], text: mark[0] }));
    }
    box.append(head, ...node.lines.map(text => el('span', { text })));
    // ORCH-G4: a door to the other end of a message, in another sheet (or the ZIA tab).
    for (const door of node.doors ?? []) {
      const where = host.where(door.chain);
      const item = el('span', { class: 'sheet-door', role: 'link', tabindex: '0', 'data-sheet-door': door.chain, 'data-dir': door.dir,
        title: door.dir === 'in' ? `Le message « ${door.message} » vient de « ${door.label} » (${where}) : ouvrir` : `Le message « ${door.message} » est attendu par « ${door.label} » (${where}) : ouvrir` },
      `${door.dir === 'in' ? '← ✉' : '→ ✉'} ${door.message} · ${where}`);
      const follow = (event: Event) => { event.stopPropagation(); event.preventDefault(); host.go(door.chain); };
      item.addEventListener('click', follow);
      item.addEventListener('pointerdown', event => event.stopPropagation());
      item.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') follow(event); });
      box.append(item);
    }
    // LOGIQUE-1: the objects (or links) it stands for, each a click away; then what is linked further off.
    if (node.members) {
      const list = el('span', { class: 'sheet-members', 'data-sheet-members': String(node.members.length) });
      for (const member of node.members) {
        list.append(chip(member.label.replace(/^.*?(?: · | « )/, '').replace(/ »$/, ''), member.label, member.entity ?? member.chain ?? '', () => { if (member.entity) host.choose?.(member.entity); else if (member.chain) host.open(member.chain); }));
      }
      box.append(list);
    }
    for (const ref of node.refs ?? []) {
      const mark = chip(`${ref.dir === 'in' ? '←' : '→'} ${ref.label}`, ref.dir === 'in' ? `Vient de « ${ref.label} » : y aller` : `Va vers « ${ref.label} » : y aller`, ref.to, () => reveal(ref.to));
      mark.className = 'sheet-ref';
      mark.dataset.kind = ref.kind;
      box.append(mark);
    }
    const place = moved.get(key)?.get(node.id) ?? [node.x, node.y];
    box.style.left = `${place[0]}px`;
    box.style.top = `${place[1]}px`;
    box.style.width = `${SHEET_NODE.width}px`;
    let drag: { x: number; y: number; from: [number, number]; moved: boolean } | undefined;
    box.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      drag = { x: event.clientX, y: event.clientY, from: [box.offsetLeft, box.offsetTop], moved: false };
      box.setPointerCapture(event.pointerId);
    });
    box.addEventListener('pointermove', event => {
      if (!drag) return;
      const dx = (event.clientX - drag.x) / frame.scale, dy = (event.clientY - drag.y) / frame.scale;
      if (!drag.moved && Math.hypot(dx, dy) * frame.scale < 4) return;
      drag.moved = true;
      const at: [number, number] = [Math.round(drag.from[0] + dx), Math.round(drag.from[1] + dy)];
      box.style.left = `${at[0]}px`;
      box.style.top = `${at[1]}px`;
      const sheet = moved.get(key) ?? new Map<string, [number, number]>();
      sheet.set(node.id, at);
      moved.set(key, sheet);
      wire();
    });
    box.addEventListener('pointerup', () => { if (drag?.moved) box.dataset.dragged = ''; drag = undefined; });
    box.addEventListener('click', event => {
      // A drag is not a click.
      if (box.dataset.dragged !== undefined) { delete box.dataset.dragged; event.stopImmediatePropagation(); event.preventDefault(); return; }
      if (node.entity) host.choose?.(node.entity); else host.open(node.chain);
    });
    return box;
  }
  /** A small link inside a node (a node is a button already: no button in it). */
  function chip(text: string, title: string, target: string, run: () => void) {
    const item = el('span', { class: 'sheet-chip', role: 'link', tabindex: '0', title, 'data-sheet-chip': target, text });
    const follow = (event: Event) => { event.stopPropagation(); event.preventDefault(); run(); };
    item.addEventListener('click', follow);
    item.addEventListener('pointerdown', event => event.stopPropagation());
    item.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') follow(event); });
    return item;
  }
  /** Brings a node to the middle of the canvas, and chooses its object. */
  function reveal(id: string) {
    const box = boxes.get(id);
    if (!box) return;
    frame = { ...frame, pan: [frame.pan[0], canvas.clientHeight / 2 - (box.offsetTop + box.offsetHeight / 2) * frame.scale] };
    apply();
    const entity = graph.nodes.find(node => node.id === id)?.entity;
    if (entity) host.choose?.(entity);
  }

  /** The chains stacked with the real heights of their nodes (the layout only guessed them). */
  function stack() {
    const own = moved.get(key);
    for (const title of titles.splice(0)) title.remove();
    if (graph.heads) {
      let y = 0;
      const rows = Math.max(0, ...graph.nodes.map(node => (node.row ?? 0) + 1));
      for (let row = 0; row < rows; row++) {
        const head = graph.heads.find(item => item.row === row);
        if (head) {
          if (row) y += 10;
          const title = el('h4', { class: 'sheet-head', text: head.title });
          title.style.top = `${y}px`;
          titles.push(title);
          plane.append(title);
          y += 28;
        }
        let height = 0;
        for (const node of graph.nodes) if (node.row === row) {
          const box = boxes.get(node.id)!;
          if (!own?.has(node.id)) box.style.top = `${y}px`;
          height = Math.max(height, box.offsetHeight);
        }
        y += height + 28;
      }
      return;
    }
    let top = 0;
    const byChain = new Map<string, SheetGraph['nodes'][number][]>();
    for (const node of graph.nodes) byChain.set(node.chain, [...(byChain.get(node.chain) ?? []), node]);
    for (const list of byChain.values()) {
      let bottom = top;
      for (const column of [0, 1, 2]) {
        let y = top;
        for (const node of list.filter(item => item.column === column)) {
          const box = boxes.get(node.id)!;
          if (!own?.has(node.id)) box.style.top = `${y}px`;
          y += box.offsetHeight + SHEET_NODE.gapY;
        }
        bottom = Math.max(bottom, y);
      }
      top = bottom - SHEET_NODE.gapY + SHEET_NODE.chainGap;
    }
  }
  /** Draws `next` (the sheet `id`); `below`: the built-in logic of its objects, under the chains. */
  function draw(next: SheetGraph, id: string, below?: HTMLElement) {
    const again = id === key;
    graph = next;
    key = id;
    extra = below;
    boxes.clear();
    for (const child of [...plane.children]) if (child !== wires) child.remove();
    for (const node of graph.nodes) {
      const box = nodeBox(node);
      plane.append(box);
      boxes.set(node.id, box);
    }
    stack();
    canvas.querySelector('.sheet-builtin')?.remove();
    if (below) { below.classList.add('sheet-builtin'); canvas.append(below); }
    columns.hidden = !!graph.heads;
    legend.hidden = !graph.heads;
    palette.hidden = !!graph.heads || !host.palette?.length;
    empty.hidden = graph.nodes.length > 0;
    empty.textContent = 'Aucune réaction ni lien « tant que » ici. « + Nouveau… » ou un objet glissé depuis Capacités en crée un.';
    wire();
    if (!again) {
      const kept = frames.get(id);
      if (kept) { frame = kept; apply(); } else fit(true);
    } else apply();
  }
  return {
    element: canvas,
    draw,
    /** The chain shown lit (its nodes marked, the others dimmed a little). */
    light(chain: string | undefined) {
      for (const box of boxes.values()) {
        box.toggleAttribute('data-chosen', !!chain && box.dataset.mixedLine === chain);
        box.toggleAttribute('data-dim', !!chain && box.dataset.mixedLine !== chain);
      }
    },
    /** The node of a production line that shows this object, marked (nothing is dimmed: the way of the pieces stays readable). */
    mark(entity: string | undefined) {
      for (const node of graph.nodes) {
        const mine = !!entity && (node.entity === entity || !!node.members?.some(member => member.entity === entity));
        const box = boxes.get(node.id)!;
        box.toggleAttribute('data-chosen', mine);
        box.removeAttribute('data-dim');
        for (const item of box.querySelectorAll<HTMLElement>('.sheet-members [data-sheet-chip]')) item.toggleAttribute('data-chosen', item.dataset.sheetChip === entity);
      }
    },
  };
}
