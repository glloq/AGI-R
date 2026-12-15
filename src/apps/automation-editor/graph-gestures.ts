import { mechanismNames } from '../../content/inspector-profile';
import { inputName, type WiringEdge, type WiringGraph } from '../../content/wiring-graph';
import { nodeHelp, stepNode, wireTargets, wiresOf, type Direction, type WireTarget } from '../../content/wiring-walk';
import { openContextMenu, openRenameField, type MenuItem } from './context-menu';
import type { DropTarget, GraphView } from './graph-view';

/** What the gestures of the graph ask of the atelier: they read keys and menus, the atelier changes the room. */
export interface GesturesHost {
  readonly canvas: HTMLCanvasElement;
  /** The panel the menu and the name field are laid over. */
  readonly layer: HTMLElement;
  readonly view: GraphView;
  /** The graph drawn. */
  graph(): WiringGraph;
  editing(): boolean;
  /** The nodes selected, the active one first. */
  selected(): readonly string[];
  label(id: string): string;
  report(text: string): void;
  /** As a click on a node; `quiet`: while the level plays, shows its commands without forcing it. */
  pick(id: string | undefined, quiet?: boolean): void;
  /** Several nodes selected at once, the first one active. */
  pickAll(ids: readonly string[]): void;
  /** As a click on a wire. */
  pickWire(edge: WiringEdge | undefined): void;
  refusal(from: string, to: string, input: string): string | undefined;
  connect(from: string, to: string, input: string): void;
  rename(id: string, name: string): void;
  isBlock(id: string): boolean;
  hasRule(edge: WiringEdge): boolean;
  openRule(edge: WiringEdge): void;
  /** Cuts the wire picked, or removes the logic blocks selected. */
  remove(): void;
  duplicate(): void;
  previewCopy(): void;
  isolate(): void;
  previewBoundary(): void;
  /** Opens the palette of blocks for a wire, a node, or nothing. */
  blocks(target: DropTarget): void;
  /** Inserts « Inverser (NON) » on a wire. */
  invert(edge: WiringEdge): void;
  /** Shows a node in the 3D view. */
  locate(id: string): void;
  /** The name of the animation a node commands or reads; undefined for any other node. */
  clipOf(id: string): string | undefined;
  /** Leaves for « Animer », on the animation of that node. */
  animate(id: string): void;
  /** The node carries a stack of actions: its controller, or one of its reading blocks. */
  isStack(id: string): boolean;
  editStack(id: string): void;
  find(): void;
  /** While the level plays. */
  why(id: string): void;
  forced(id: string): boolean;
}

const KEYS: Readonly<Record<string, Direction>> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const WAY: Readonly<Record<Direction, string>> = { left: 'à gauche', right: 'à droite', up: 'au-dessus', down: 'en dessous' };

/**
 * The graph without a pointer, and its menus (docs/44, B11, B16, B17): arrows go from node to
 * node, Entrée walks the wires of a node, L pulls a wire to an input chosen with the arrows, F2
 * renames in place, the menu key (or a right click) lists what can be done. Nothing here changes
 * the room: every action goes through the atelier, one undo step each.
 */
export function mountGraphGestures(host: GesturesHost, signal: AbortSignal) {
  const { canvas, view } = host;
  /** A wire being pulled from the keyboard: the inputs that take it, and the one aimed at. */
  let pulling: { from: string; targets: WireTarget[]; at: number } | undefined;
  /** The node whose wires Entrée walks through. */
  let anchor: string | undefined;
  let menu: { close(): void } | undefined;

  const node = (id: string | undefined) => (id === undefined ? undefined : host.graph().nodes.find(item => item.id === id));
  const active = () => (host.editing() ? host.selected()[0] : view.picked);
  const same = (a: WiringEdge, b: WiringEdge) => a.from === b.from && a.to === b.to && a.input === b.input;
  const help = (id: string) => { const item = node(id); return item ? nodeHelp(item, mechanismNames[item.type]) : ''; };

  function stopPull(text?: string) {
    if (!pulling) return;
    pulling = undefined;
    view.aim(undefined);
    if (text) host.report(text);
  }
  function tellPull() {
    if (!pulling) return;
    const target = pulling.targets[pulling.at]!;
    view.aim(pulling.from, target);
    const port = target.input === 'in' ? '' : ` (${inputName(target.input)})`;
    host.report(`Fil de « ${host.label(pulling.from)} » vers « ${host.label(target.id)} »${port}${target.taken ? ', à la place du fil déjà là' : ''} — ${pulling.at + 1}/${pulling.targets.length}. Flèches : une autre entrée ; Entrée : relier ; Échap : abandonner.`);
  }
  /** Starts a wire at the output of the active node, aimed at the nearest input further right that takes it. */
  function startPull(id = active()) {
    const from = node(id);
    if (!from) return host.report('Sélectionnez d’abord le nœud d’où part le fil (flèches).');
    if (!from.output) return host.report(`« ${from.label} » n’émet pas de signal : aucun fil n’en part.`);
    const targets = wireTargets(host.graph(), from.id, (to, input) => !host.refusal(from.id, to, input));
    if (!targets.length) return host.report(`Aucune entrée de ce graphe n’accepte un fil venu de « ${from.label} ».`);
    const ahead = targets.findIndex(target => (node(target.id)?.x ?? 0) > from.x);
    pulling = { from: from.id, targets, at: Math.max(0, ahead) };
    tellPull();
  }
  function walkPull(direction: Direction) {
    if (!pulling) return;
    const count = pulling.targets.length;
    pulling.at = (pulling.at + (direction === 'right' || direction === 'down' ? 1 : count - 1)) % count;
    tellPull();
  }

  /** An arrow: from node to node, or through the wires of a node once one is picked. */
  function arrow(direction: Direction, add: boolean) {
    const wire = view.wire;
    if (wire && host.editing()) {
      if (direction === 'left' || direction === 'right') {
        const next = direction === 'left' ? wire.from : wire.to;
        host.pick(next);
        return host.report(help(next));
      }
      const wires = wiresOf(host.graph(), anchor !== undefined && (wire.from === anchor || wire.to === anchor) ? anchor : (anchor = wire.to));
      const at = wires.findIndex(edge => same(edge, wire));
      if (wires.length < 2 || at < 0) return host.report('Ce nœud n’a pas d’autre fil. Flèche gauche ou droite : aller à un bout du fil.');
      return host.pickWire(wires[(at + (direction === 'down' ? 1 : wires.length - 1)) % wires.length]);
    }
    const from = active();
    const next = stepNode(host.graph(), from, direction);
    if (!next) return host.report(from === undefined ? 'Ce graphe n’a aucun nœud.' : `Aucun nœud ${WAY[direction]} de « ${host.label(from)} ».`);
    if (add && host.editing()) {
      // The node reached becomes the active one; those already selected stay selected.
      const ids = [next, ...host.selected().filter(id => id !== next)];
      host.pickAll(ids);
      return host.report(`${ids.length} nœuds sélectionnés ; « ${host.label(next)} » est le nœud actif.`);
    }
    host.pick(next, true);
    view.select(next, true);
    host.report(help(next));
  }
  /** Entrée on a node: its first wire is picked, then the arrows walk through the others. */
  function enterWires() {
    const id = active();
    if (id === undefined) return host.report('Flèches : aller de nœud en nœud. Entrée : les fils du nœud. L : tirer un fil. F2 : renommer.');
    const wires = wiresOf(host.graph(), id);
    if (!wires.length) return host.report(`« ${host.label(id)} » n’a aucun fil. L en tire un depuis sa sortie.`);
    anchor = id;
    host.pickWire(wires[0]);
  }
  function rename(id = active()) {
    const item = node(id);
    const box = item ? view.nodeBox(item.id) : undefined;
    if (!item || !box || !host.editing()) return;
    view.select(item.id, true);
    const placed = view.nodeBox(item.id) ?? box;
    openRenameField(host.layer, { ...placed, height: view.headHeight }, item.label, name => {
      if (name === undefined) return host.report(`« ${item.label} » garde son nom.`);
      host.rename(item.id, name);
    }, canvas);
    host.report('Entrée garde le nouveau nom, Échap l’abandonne.');
  }

  // ---- Menus ------------------------------------------------------------------------------------
  function items(target: DropTarget): { title: string; items: MenuItem[] } {
    const editing = host.editing();
    if (target.edge) {
      const edge = target.edge;
      const text = `« ${host.label(edge.from)} » → « ${host.label(edge.to)} »`;
      return { title: `Fil ${text}`, items: [
        { id: 'insert', text: 'Insérer un bloc…', run: () => host.blocks({ edge }) },
        { id: 'invert', text: 'Inverser (insérer un NON)', ...(edge.type === 'boolean' ? {} : { disabled: 'Ce fil porte un nombre : un NON n’inverse qu’un oui/non.' }), run: () => host.invert(edge) },
        { id: 'rule', text: 'Modifier sa règle', key: 'Entrée', ...(host.hasRule(edge) ? {} : { disabled: 'Ce fil relie deux blocs à l’intérieur d’une règle : ouvrez « Règles ».' }), run: () => host.openRule(edge) },
        { id: 'cut', text: 'Couper le fil', key: 'Suppr', run: () => host.remove() },
      ] };
    }
    const item = node(target.node);
    if (item && editing) {
      // What an animation does in time is written in « Animer » (docs/44, F4): one line leads there.
      // Not while the level plays: opening an atelier goes back to the editor, and would end the try.
      const clip = host.clipOf(item.id);
      const animate: MenuItem[] = clip !== undefined ? [{ id: 'animate', text: `Ouvrir « ${clip} » dans « Animer »`, run: () => host.animate(item.id) }] : [];
      // The controller and the reading blocks of a stack of actions (docs/44, A13) open its steps.
      if (host.isStack(item.id)) animate.unshift({ id: 'stack', text: 'Modifier la suite…', run: () => host.editStack(item.id) });
      const several = host.selected().length > 1 && host.selected().includes(item.id);
      return { title: several ? `${host.selected().length} nœuds sélectionnés` : `« ${item.label} »`, items: [
        { id: 'rename', text: 'Renommer', key: 'F2', run: () => rename(item.id) },
        { id: 'wire', text: 'Tirer un fil de sa sortie', key: 'L', ...(item.output ? {} : { disabled: 'Ce nœud n’émet pas de signal.' }), run: () => startPull(item.id) },
        { id: 'append', text: 'Brancher un bloc à sa sortie…', ...(item.output ? {} : { disabled: 'Ce nœud n’émet pas de signal.' }), run: () => host.blocks({ node: item.id }) },
        ...(several ? [{ id: 'boundary', text: 'Connexions du montage…', run: () => host.previewBoundary() },
          { id: 'isolate', text: 'Isoler le montage et ses voisins', run: () => host.isolate() },
          { id: 'preview-copy', text: 'Aperçu de la copie…', run: () => host.previewCopy() }] : []),
        { id: 'copy', text: several ? 'Dupliquer avec leurs fils' : 'Dupliquer avec ses fils', key: 'Ctrl+D', run: () => host.duplicate() },
        { id: 'locate', text: 'Montrer dans la salle', run: () => host.locate(item.id) },
        ...(several ? [] : animate),
        { id: 'remove', text: several ? 'Retirer les blocs logiques' : 'Retirer le bloc', key: 'Suppr', ...(host.selected().some(id => host.isBlock(id)) ? {} : { disabled: 'Un objet de la salle se supprime depuis « Construire ».' }), run: () => host.remove() },
      ] };
    }
    if (item) {
      const forced = host.forced(item.id);
      return { title: `« ${item.label} »`, items: [
        { id: 'why', text: 'Pourquoi ce nœud ?', run: () => host.why(item.id) },
        { id: 'force', text: forced ? 'Relâcher (il suit de nouveau le jeu)' : 'Forcer ou commander', key: 'Espace', run: () => host.pick(item.id) },
      ] };
    }
    return { title: 'Graphe', items: [
      ...(editing ? [
        { id: 'block', text: 'Ajouter un bloc…', run: () => host.blocks({}) },
        { id: 'all', text: 'Tout sélectionner', key: 'Ctrl+A', run: () => selectAll() },
      ] : []),
      { id: 'find', text: 'Chercher un nœud…', key: 'Ctrl+F', run: () => host.find() },
      { id: 'fit', text: 'Taille réelle', key: '0', run: () => view.zoomTo(1) },
    ] };
  }
  /** Opens the menu of a node, a wire or the background, at a point of the window. */
  function openMenu(target: DropTarget, clientX: number, clientY: number) {
    stopPull();
    // What the menu is about is selected first, as a click would: its lines act on the selection.
    if (target.edge && host.editing()) host.pickWire(target.edge);
    else if (target.edge) target = {};
    else if (target.node !== undefined && !(host.editing() && host.selected().includes(target.node))) host.pick(target.node, true);
    const built = items(target);
    menu = openContextMenu(host.layer, [clientX, clientY], built.title, built.items, canvas);
  }
  /** The menu of what is selected, from the keyboard: next to the node, or in the middle of the wire. */
  function keyMenu() {
    const wire = host.editing() ? view.wire : undefined;
    const id = wire ? undefined : active();
    const box = id === undefined ? undefined : view.nodeBox(id);
    const at = wire ? view.wirePoint(wire) : box ? [box.left + box.width - 8, box.top + 12] as const : undefined;
    const frame = canvas.getBoundingClientRect();
    openMenu(wire ? { edge: wire } : id !== undefined && box ? { node: id } : {}, at?.[0] ?? frame.left + 12, at?.[1] ?? frame.top + 12);
  }
  function selectAll() {
    const ids = host.graph().nodes.map(item => item.id);
    if (!ids.length) return;
    const first = active();
    host.pickAll(first !== undefined && ids.includes(first) ? [first, ...ids.filter(id => id !== first)] : ids);
    host.report(`${ids.length} nœuds sélectionnés (tout le graphe affiché). Ctrl+D les duplique avec leurs fils.`);
  }

  /** A key pressed on the graph; true when it was used here. */
  function key(event: KeyboardEvent): boolean {
    if (document.activeElement !== canvas) return false;
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
    const direction = plain ? KEYS[event.key] : undefined;
    const letter = event.key.toLowerCase();
    if (pulling) {
      if (event.key === 'Escape') stopPull('Fil abandonné : rien n’est changé.');
      else if (event.key === 'Enter') {
        const { from, targets, at } = pulling;
        stopPull();
        host.connect(from, targets[at]!.id, targets[at]!.input);
      } else if (direction) walkPull(direction);
      // Zoom keys still zoom; anything else waits for the wire to be dropped.
      else return plain && !['+', '=', '-', '0'].includes(event.key);
      return true;
    }
    view.keyed = true;
    if (direction) { arrow(direction, event.shiftKey); return true; }
    if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) { keyMenu(); return true; }
    if ((event.key === ' ' || event.key === 'Enter') && !host.editing()) {
      const id = active();
      if (id === undefined) host.report('Flèches : aller de nœud en nœud. Espace : forcer ou commander le nœud.');
      else host.pick(id);
      return true;
    }
    if (!host.editing()) return false;
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && letter === 'a') { selectAll(); return true; }
    if (event.key === 'F2') { rename(); return true; }
    if (event.key === 'Enter' && !view.wire) { enterWires(); return true; }
    if (plain && letter === 'l') { startPull(); return true; }
    // Shortcuts of « Construire » that move, turn or link the object selected: not from the graph, where nothing would show it.
    if (plain && (letter === 'r' || letter === 'k' || event.key === 'PageUp' || event.key === 'PageDown')) {
      host.report('Sur le graphe, cette touche ne déplace, ne tourne ni ne lie l’objet sélectionné : cliquez la vue 3D pour le faire.');
      return true;
    }
    return false;
  }
  // While the level plays the editor does not pass the keys on: the graph listens for them itself.
  canvas.addEventListener('keydown', event => {
    if (host.editing() || !key(event)) return;
    event.preventDefault();
  }, { signal });
  canvas.addEventListener('pointerdown', () => { view.keyed = false; stopPull(); }, { signal });
  canvas.addEventListener('blur', () => stopPull(), { signal });
  signal.addEventListener('abort', () => menu?.close());

  return {
    key,
    openMenu,
    rename,
    /** The graph changed or the mode did: a wire being pulled and an open menu are dropped. */
    reset() { stopPull(); menu?.close(); anchor = undefined; },
    get pulling() { return pulling !== undefined; },
  };
}
