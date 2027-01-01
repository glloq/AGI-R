import { isDuctTube } from '../content/duct-tubes';
import { notesOf, noteTitle, sortedNotes } from '../content/author-notes';
import { descendants, sceneTree, type TreeNode } from '../content/hierarchy';
import { OPENING_DEFAULTS, ROOM_LIGHT_MODES } from '../content/floor-plan-data';
import { bareOpenings } from '../content/plan-openings';
import { doorRooms } from '../content/floor-plan';
import { planRoomGroups } from '../content/room-groups';
import { icon } from './icons';
import type { Entity, Room } from '../content/room';
import type { LightPart } from './lighting-panel';
import { meshKind } from '../content/mesh-config';
import { meshKindMark } from './mesh-panel';
import type { mountSandboxEditor } from './sandbox-editor';
export { sceneTreeMarkup } from './studio-markup';

type Editor = ReturnType<typeof mountSandboxEditor>;


/** An icon left of a name, in the slot of the mesh-kind cube (robot, global light and its parts). */
function treeMark(name: 'robot' | 'sun' | 'sky', label: string) {
  const mark = document.createElement('span');
  mark.className = `tree-mark tree-mark-${name}`;
  mark.dataset.treeMark = name;
  mark.setAttribute('role', 'img');
  mark.setAttribute('aria-label', label);
  mark.innerHTML = icon(name);
  return mark;
}

/** A short tag for the kind of an entity, shown before its name. */
function kind(entity: Entity) {
  const type = entity.mechanism?.type;
  if (type === 'decal') return 'Affichage';
  if (type === 'light') return 'Lumière';
  if (type) return 'Mécanisme';
  if (entity.model) return 'Objet';
  if (entity.shape === 'ramp') return 'Rampe';
  if (entity.shape === 'stairs') return 'Escalier';
  return Math.max(...entity.size) >= 2.4 ? 'Structure' : 'Bloc';
}

/**
 * Scene tree of the editor, like a CAD feature tree: each entity under what carries it (floor →
 * table → paper), collapsed by default. A click chooses, Shift+click adds to the selection; the
 * branch of the active object opens so it can be seen. Links are made with K (or the inspector).
 */
/**
 * `onLight`: a global light row was chosen (ambience, fill suns, shadow sun): the inspector shows
 * the room with that part's section.
 */
/** `onRobot`: the robot row was chosen: the inspector shows its settings for the level (greg 2026-12-11). */
/** What the « Niveau » root of the tree opens (lot C5): the level settings, the 2D plan, a route. */
export interface LevelLinks {
  openTab(tab: LevelSettingTab): void;
  openPlan(): void;
  selectRoute(id: string): void;
  /** An author's note (docs/234): in the inspector, the view brought to it. */
  chooseNote(id: string): void;
  /** An opening of the plan with no part in the view (an arch): the « Portes » tool, on it (INSPECTEUR-8). */
  openOpening?(id: string): void;
  /** Whether the inspector shows the robot's settings (its row is then the chosen one). */
  robotShown?(): boolean;
  /** Shows the level's light (`''`) or a room's in the inspector (lot LUMIERE-PIECE). */
  showLight?(target: string): void;
  /** The light the inspector shows: `''` the level's, a room's id, undefined none. */
  lightShown?(): string | undefined;
}

/** The tabs of « Réglages niveau » the root lists, in the dialog's order (level-dialog.ts). */
const LEVEL_SETTINGS = [
  { id: 'general', label: 'Général', hint: 'Titre, consigne, sortie' },
  { id: 'ambience', label: 'Ambiance', hint: 'Lumière, sons, vue de l’éditeur' },
  { id: 'objectives', label: 'Objectifs', hint: 'Étapes à prouver' },
  { id: 'texts', label: 'Textes', hint: 'Tout ce que lit ou entend le joueur' },
  { id: 'loading', label: 'Chargement', hint: 'Écran et transmissions' },
  { id: 'ghost', label: 'Ghost Protocol', hint: 'Anciens codes des terminaux' },
  { id: 'browser', label: 'Browser Protocol', hint: 'Console et cookies du jeu' },
  { id: 'engine', label: 'Moteur & performances', hint: 'Ombres, profils, budget' },
  { id: 'checks', label: 'Vérification', hint: 'Problèmes du niveau' },
] as const;
export type LevelSettingTab = (typeof LEVEL_SETTINGS)[number]['id'];

export function mountSceneTree(root: HTMLElement, editor: Editor, onInfer: () => void, onLight: (part: LightPart) => void = () => undefined, onRobot: () => void = () => undefined, level?: LevelLinks) {
  const tree = root.querySelector<HTMLElement>('[data-tree-root]')!;
  const hint = root.querySelector<HTMLElement>('[data-tree-hint]')!;
  const actions = root.querySelector<HTMLElement>('[data-tree-actions]')!;
  const help = root.querySelector<HTMLElement>('[data-tree-help]')!;
  const filter = root.querySelector<HTMLInputElement>('[data-tree-filter]')!;
  const filterLabel = root.querySelector<HTMLElement>('[data-tree-filter-label]')!;
  filter.oninput = () => render(true);
  const inferButton = root.querySelector<HTMLElement>('[data-tree-infer]')!;
  inferButton.classList.add('has-icon');
  inferButton.innerHTML = icon('chain');
  const expanded = new Set<string>();
  let shown = '';
  /** What is chosen now, and the rows that show it: a choice repaints them, the tree is not built again. */
  let chosen: { readonly selected: ReadonlySet<string>; readonly active: string | undefined } = { selected: new Set(), active: undefined };
  let marked = '';
  const marks: (() => void)[] = [];
  /** A row that shows whether it is chosen, and whether it is the active one. */
  function showChoice(li: HTMLLIElement, isChosen: () => boolean, isActive = isChosen) {
    const paint = () => {
      const selected = String(isChosen());
      if (li.getAttribute('aria-selected') !== selected) li.setAttribute('aria-selected', selected);
      if (!isActive()) delete li.dataset.active;
      else if (li.dataset.active !== 'true') li.dataset.active = 'true';
    };
    marks.push(paint);
    paint();
  }
  /** A name being typed in the tree: no rebuild under the field (it would lose the focus). */
  let renaming = false;
  // The salle of the active object opens when it is chosen, not at every refresh (it can be closed).
  let revealed: string | undefined;

  /**
   * Lock of floor-plan structure (walls, floors, ceilings): crossed arrows, greyed, while the 3D
   * editor keeps it where the plan put it; a click unlocks it for hand editing (a ceiling height).
   */
  function lockButton(name: string, ids: () => readonly string[]) {
    const lock = document.createElement('button');
    lock.type = 'button';
    lock.className = 'scene-tree-lock has-icon';
    const locked = ids().some(id => editor.isLocked(id));
    lock.dataset.locked = String(locked);
    lock.innerHTML = icon(locked ? 'moveOff' : 'move');
    lock.setAttribute('aria-label', `${locked ? 'Débloquer' : 'Rebloquer'} « ${name} »`);
    lock.title = locked
      ? 'Suit sa pièce : cliquer pour le déplacer ou le redimensionner à la main'
      : 'Débloqué : modifiable dans la vue. Cliquer pour le rebloquer (changer sa pièce le remet en place)';
    lock.onclick = event => {
      event.stopPropagation();
      editor.setLocked(ids(), !locked);
      render(true);
    };
    return lock;
  }

  /** Eye button: hidden when every id is hidden; a click hides them all, or shows them all. */
  function eyeButton(name: string, ids: () => readonly string[]) {
    const eye = document.createElement('button');
    eye.type = 'button';
    eye.className = 'scene-tree-eye has-icon';
    const hidden = ids().every(id => editor.isHidden(id));
    eye.dataset.hidden = String(hidden);
    eye.innerHTML = icon(hidden ? 'eyeOff' : 'eye');
    eye.setAttribute('aria-label', `${hidden ? 'Afficher' : 'Masquer'} « ${name} » dans l’éditeur`);
    eye.title = hidden ? 'Afficher dans l’éditeur' : 'Masquer dans l’éditeur (le jeu le garde)';
    eye.onclick = event => {
      event.stopPropagation();
      const all = ids();
      editor.setHidden(all, !all.every(id => editor.isHidden(id)));
    };
    return eye;
  }

  /**
   * A salle: a room of the floor plan (its floor, ceiling, own walls and everything inside), or the
   * whole document when it has no plan (then open by default). Its eye hides the whole salle; its
   * arrow selects all it holds (to set « Config Mesh » for the group at once); a click on its name
   * chooses its floor.
   */
  function group(id: string, name: string, tag: string, members: readonly string[], room: Room, pick?: string, openByDefault = false) {
    const li = document.createElement('li');
    li.setAttribute('role', 'treeitem');
    li.dataset.treeItem = `room:${id}`;
    const inside = new Set(members);
    const isOpen = () => (openByDefault ? !expanded.has(`room:${id}:closed`) : expanded.has(`room:${id}`));
    const open = isOpen();
    li.setAttribute('aria-expanded', String(open));
    const row = document.createElement('div');
    row.className = 'scene-tree-row scene-tree-group';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'scene-tree-toggle';
    toggle.textContent = open ? '▾' : '▸';
    toggle.title = open ? 'Replier' : `Déplier (${members.length})`;
    toggle.onclick = event => {
      event.stopPropagation();
      const key = openByDefault ? `room:${id}:closed` : `room:${id}`;
      if (open === openByDefault) expanded.add(key);
      else expanded.delete(key);
      render(true);
    };
    const label = document.createElement('span');
    label.className = 'scene-tree-label';
    label.textContent = name;
    const kindTag = document.createElement('span');
    kindTag.className = 'scene-tree-kind';
    kindTag.textContent = `${tag} · ${members.length}`;
    const everything = () => [...members, ...descendants(room.entities, members)];
    // The structure of the room (walls, floor, ceiling) unlocks at once from its row.
    const structure = members.filter(member => room.entities.find(entity => entity.id === member)?.structure);
    const all = document.createElement('button');
    all.type = 'button';
    all.className = 'scene-tree-select has-icon';
    all.dataset.treeSelectAll = id;
    all.innerHTML = icon('pointer');
    all.setAttribute('aria-label', `Tout sélectionner dans « ${name} »`);
    all.title = 'Sélectionner tout ce que contient le niveau (réglages « Physique et collisions » du groupe en une fois)';
    all.onclick = event => {
      event.stopPropagation();
      editor.selectGroup(everything());
    };
    row.append(toggle, label, kindTag, ...(structure.length ? [lockButton(name, () => structure)] : []), all, eyeButton(name, everything));
    row.onclick = () => { if (pick) editor.select(pick); };
    li.append(row);
    if (open) {
      const list = document.createElement('ul');
      list.setAttribute('role', 'group');
      const subset = room.entities.filter(entity => inside.has(entity.id));
      // First, the room's lights: one click selects them all (lot LUMIERE-1, note 15).
      const lamps = room.entities.filter(entity => entity.mechanism?.type === 'light' && (inside.has(entity.id) || everything().includes(entity.id))).map(entity => entity.id);
      // With a plan, its row sets the room's ambience in the inspector (LUMIERE-PIECE); else it chooses the lamps.
      const planned = room.floorPlan?.rooms.find(item => item.id === id);
      const count = lamps.length ? `${lamps.length} lampe${lamps.length > 1 ? 's' : ''}` : 'aucune lampe';
      const lights = lightRow(`room-light:${id}`, planned && level?.showLight ? 'Lumière' : 'Lumières de la pièce', planned && level?.showLight ? (planned.light ? ROOM_LIGHT_MODES[planned.light].label : 'comme le niveau') : count,
        () => { if (planned && level?.showLight) level.showLight(id); else if (lamps.length) editor.selectGroup(lamps); });
      if (planned && level?.showLight) lights.title = `Lumière de la pièce (${count}) : couleur, force, lampes du plafond et lampes posées, dans l’inspecteur`;
      markLight(lights, id);
      list.append(lights);
      // Roots of the group: members whose support is not in the same room.
      for (const node of sceneTree(subset)) list.append(item(node, name));
      li.append(list);
    }
    return li;
  }

  /** `inside`: the room whose branch it stands in, not said again after its name (« Mur · Accueil »). */
  function item(node: TreeNode, inside?: string): HTMLLIElement {
    const li = document.createElement('li');
    li.setAttribute('role', 'treeitem');
    li.dataset.treeItem = node.entity.id;
    showChoice(li, () => chosen.selected.has(node.entity.id), () => node.entity.id === chosen.active);
    const row = document.createElement('div');
    row.className = 'scene-tree-row';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'scene-tree-toggle';
    if (node.children.length) {
      const open = expanded.has(node.entity.id);
      li.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? '▾' : '▸';
      toggle.title = open ? 'Replier' : `Déplier (${node.children.length})`;
      toggle.onclick = event => {
        event.stopPropagation();
        if (expanded.has(node.entity.id)) expanded.delete(node.entity.id);
        else expanded.add(node.entity.id);
        render(true);
      };
    } else toggle.disabled = true;
    const label = document.createElement('span');
    label.className = 'scene-tree-label';
    label.textContent = inside && node.entity.structure && node.entity.label.endsWith(` · ${inside}`) ? node.entity.label.slice(0, -inside.length - 3) : node.entity.label;
    // Mesh kind (Config Mesh): grey visual, green simple, blue geometric, yellow trigger.
    const mark = meshKindMark(meshKind(node.entity));
    const tag = document.createElement('span');
    tag.className = 'scene-tree-kind';
    tag.textContent = node.children.length ? `${kind(node.entity)} · ${node.children.length}` : kind(node.entity);
    // Eye: hides the object (and what it carries) in the editor view only, the game keeps it.
    const subtree = () => [node.entity.id, ...descendants(editor.document?.entities ?? [], [node.entity.id])];
    // The kind gives way to the name in a narrow panel: both are whole here.
    row.title = `${node.entity.label} · ${tag.textContent}`;
    row.append(toggle, mark, label, tag, ...(node.entity.structure ? [lockButton(node.entity.label, () => [node.entity.id])] : []), eyeButton(node.entity.label, subtree));
    row.onclick = event => {
      if (event.shiftKey) editor.toggle(node.entity.id);
      else editor.select(node.entity.id);
    };
    // Right click: rename in place (lot CONSTRUIRE-3, greg's note 17).
    row.addEventListener('contextmenu', event => {
      event.preventDefault();
      rename(label, node.entity.label, name => {
        const room = editor.document;
        return Boolean(room && editor.commit({ ...room, entities: room.entities.map(entity => entity.id === node.entity.id ? { ...entity, label: name } : entity) }));
      });
    });
    li.append(row);
    if (node.children.length && expanded.has(node.entity.id)) {
      const group = document.createElement('ul');
      group.setAttribute('role', 'group');
      for (const child of node.children) group.append(item(child));
      li.append(group);
    }
    return li;
  }

  /** The robot, first of all: its row opens its settings in the inspector (start, capsule, capabilities). */
  function robot() {
    const li = document.createElement('li');
    li.setAttribute('role', 'treeitem');
    li.dataset.treeItem = 'robot';
    showChoice(li, () => Boolean(level?.robotShown?.()));
    const row = document.createElement('div');
    row.className = 'scene-tree-row';
    const spacer = document.createElement('button');
    spacer.type = 'button';
    spacer.className = 'scene-tree-toggle';
    spacer.disabled = true;
    const label = document.createElement('span');
    label.className = 'scene-tree-label';
    label.textContent = 'Robot R‑01';
    const tag = document.createElement('span');
    tag.className = 'scene-tree-kind';
    const capsule = editor.document?.entities.some(entity => entity.mechanism?.type === 'capsule' && entity.mechanism.start);
    tag.textContent = capsule ? 'Capsule' : 'Départ';
    row.title = 'Réglages du robot pour ce niveau : départ (direct ou capsule), modes, capacités, batterie';
    row.append(spacer, treeMark('robot', 'Robot'), label, tag);
    row.onclick = () => onRobot();
    li.append(row);
    return li;
  }

  /** A row of the tree that is not an entity: a toggle (or its place), a mark, a name, a tag. */
  function branch(key: string, name: string, tag: string, options: { mark?: HTMLElement; children?: () => HTMLLIElement[]; openByDefault?: boolean; title?: string; onClick?: () => void } = {}) {
    const li = document.createElement('li');
    li.setAttribute('role', 'treeitem');
    li.dataset.treeItem = key;
    const row = document.createElement('div');
    row.className = 'scene-tree-row';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'scene-tree-toggle';
    const children = options.children;
    const stateKey = options.openByDefault ? `${key}:closed` : key;
    const open = children ? (options.openByDefault ? !expanded.has(stateKey) : expanded.has(stateKey)) : false;
    if (children) {
      li.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? '▾' : '▸';
      toggle.title = open ? 'Replier' : 'Déplier';
      toggle.onclick = event => {
        event.stopPropagation();
        if (expanded.has(stateKey)) expanded.delete(stateKey);
        else expanded.add(stateKey);
        render(true);
      };
    } else toggle.disabled = true;
    const label = document.createElement('span');
    label.className = 'scene-tree-label';
    label.textContent = name;
    const kindTag = document.createElement('span');
    kindTag.className = 'scene-tree-kind';
    kindTag.textContent = tag;
    if (options.title) row.title = options.title;
    row.append(toggle, ...(options.mark ? [options.mark] : []), label, kindTag);
    row.onclick = () => {
      if (options.onClick) options.onClick();
      else toggle.click();
    };
    li.append(row);
    if (children && open) {
      const list = document.createElement('ul');
      list.setAttribute('role', 'group');
      list.append(...children());
      li.append(list);
    }
    return li;
  }

  /**
   * « Niveau » (lot C5, docs/58): the base of the level, first and open. Its 2D plan, its settings
   * (one row per tab of « Réglages niveau »), its routes, then the robot, the global light and the
   * rooms with everything in them.
   */
  function levelRoot(room: Room, content: HTMLLIElement[]) {
    const plan = room.floorPlan;
    const routes = (room.routes ?? []).filter(route => !isDuctTube(route)) as readonly { id: string; profile: string }[];
    const objectives = room.objectives?.steps.length ?? 0;
    const planRow = branch('level:plan', 'Pièces du niveau', plan ? `${plan.rooms.length} pièce(s)` : 'à créer', {
      mark: iconMark('plan', 'Plan'),
      title: 'Modifier les pièces dans la vue 3D : taille, hauteur, étages, murs (Outils › Architecture › Pièces)',
      onClick: () => level?.openPlan(),
    });
    const settings = branch('level:settings', 'Réglages du niveau', 'Réglages', {
      mark: iconMark('sliders', 'Réglages'),
      children: () => LEVEL_SETTINGS.map(tab => branch(`level:tab:${tab.id}`, tab.label, tab.id === 'objectives' && objectives ? `${objectives} étape(s)` : '', {
        title: `${tab.hint} : ouvrir « Réglages du niveau », onglet « ${tab.label} »`,
        onClick: () => level?.openTab(tab.id),
      })),
    });
    const routeRows = routes.length ? [branch('level:routes', 'Tracés', `${routes.length}`, {
      mark: iconMark('branch', 'Tracés'),
      title: 'Marquages au sol, câbles et tuyaux du niveau',
      children: () => routes.map(route => branch(`route:${route.id}`, route.id, route.profile === 'floor-line' ? (/^(steps|tracks)$/.test(String((route as { style?: unknown }).style)) ? 'Usure au sol' : 'Marquage') : route.profile === 'cable' ? 'Câble' : 'Tuyau', {
        title: 'Choisir ce tracé : ses réglages et ses points dans la fenêtre « Tracés »',
        onClick: () => level?.selectRoute(route.id),
      })),
    })] : [];
    const bare = level?.openOpening ? bareOpenings(room) : [];
    const openingRows = bare.length ? [branch('level:openings', 'Ouvertures sans cadre', `${bare.length}`, {
      mark: iconMark('plan', 'Ouvertures'),
      title: 'Arches et passages nus : rien à cliquer dans la vue, ils se changent dans l’outil « Portes et trappes »',
      children: () => bare.map(door => branch(`opening:${door.id}`, doorRooms(room.floorPlan!, door), OPENING_DEFAULTS[door.kind].label.replace(/ \(.*/, ''), {
        title: 'Changer ou supprimer cette ouverture dans l’outil « Portes et trappes »',
        onClick: () => level?.openOpening?.(door.id),
      })),
    })] : [];
    const notes = level ? sortedNotes(notesOf(room)) : [];
    const noteRows = notes.length ? [branch('level:notes', 'Notes d’auteur', `${notes.length}`, {
      mark: iconMark('edit', 'Notes d’auteur'),
      title: 'Ce que les auteurs ont noté dans le niveau ; jamais dans le jeu (Outils › Affichage et médias › Notes d’auteur)',
      children: () => notes.map(note => branch(`note:${note.id}`, noteTitle(note, 60), note.done ? 'Faite' : note.author ?? '', {
        title: `${note.text}\nCliquer pour l’ouvrir et y amener la vue`,
        onClick: () => level?.chooseNote(note.id),
      })),
    })] : [];
    const root = branch('level', `Niveau « ${room.title || room.id} »`, 'Base', {
      mark: iconMark('level', 'Niveau'),
      openByDefault: true,
      children: () => [...(level ? [planRow, settings] : []), ...noteRows, ...routeRows, ...openingRows, ...content],
    });
    // Right click on the root: the level's name (CONSTRUIRE-3).
    const rootRow = root.querySelector<HTMLElement>(':scope > .scene-tree-row')!;
    rootRow.addEventListener('contextmenu', event => {
      event.preventDefault();
      const current = editor.document;
      if (!current) return;
      rename(rootRow.querySelector<HTMLElement>('.scene-tree-label')!, current.title, name => {
        const now = editor.document;
        return Boolean(now && editor.commit({ ...now, title: name }));
      });
    });
    return root;
  }

  /**
   * A name edited in place: Entrée or leaving the field keeps it (one undo step), Échap gives the old
   * one back. While typing, the tree is not rebuilt.
   */
  function rename(label: HTMLElement, old: string, apply: (name: string) => boolean) {
    const input = document.createElement('input');
    input.className = 'scene-tree-rename';
    input.value = old;
    input.maxLength = 80;
    input.dataset.treeRename = '';
    input.setAttribute('aria-label', 'Nouveau nom');
    renaming = true;
    let done = false;
    const finish = (keep: boolean) => {
      if (done) return;
      done = true;
      renaming = false;
      const name = input.value.trim();
      if (keep && name && name !== old) {
        try { if (!apply(name)) editor.report('Nom refusé.'); else editor.report(`Renommé « ${name} » (Ctrl+Z pour revenir).`); } catch { editor.report('Nom refusé.'); }
      }
      render(true);
    };
    input.onkeydown = event => {
      event.stopPropagation();
      if (event.key === 'Enter') { event.preventDefault(); finish(true); }
      if (event.key === 'Escape') { event.preventDefault(); finish(false); }
    };
    input.onclick = event => event.stopPropagation();
    input.onblur = () => finish(true);
    label.replaceChildren(input);
    input.focus();
    input.select();
  }

  /** An icon left of a name (the « Niveau » rows). */
  function iconMark(name: 'plan' | 'edit' | 'sliders' | 'branch' | 'level', text: string) {
    const mark = document.createElement('span');
    mark.className = 'tree-mark';
    mark.setAttribute('role', 'img');
    mark.setAttribute('aria-label', text);
    mark.innerHTML = icon(name);
    return mark;
  }

  /** A light row is the chosen one while the inspector shows that light. */
  function markLight(li: HTMLLIElement, target: string) {
    showChoice(li, () => level?.lightShown?.() === target);
  }

  /** A light line of the tree (a source, or the lights of a room). */
  function lightRow(key: string, name: string, kindText: string, onClick: () => void) {
    const child = document.createElement('li');
    child.setAttribute('role', 'treeitem');
    child.dataset.treeItem = key;
    const line = document.createElement('div');
    line.className = 'scene-tree-row';
    const spacer = document.createElement('button');
    spacer.type = 'button';
    spacer.className = 'scene-tree-toggle';
    spacer.disabled = true;
    const text = document.createElement('span');
    text.className = 'scene-tree-label';
    text.textContent = name;
    const state = document.createElement('span');
    state.className = 'scene-tree-kind';
    state.textContent = kindText;
    line.append(spacer, treeMark('sun', 'Lumière'), text, state);
    line.onclick = onClick;
    child.append(line);
    return child;
  }

  /** « Lumière du niveau » : the lights that belong to the room, not to an object (always first). */
  function globalLight(room: Room) {
    const li = document.createElement('li');
    li.setAttribute('role', 'treeitem');
    li.dataset.treeItem = 'global-light';
    const open = !expanded.has('global-light:closed');
    li.setAttribute('aria-expanded', String(open));
    const row = document.createElement('div');
    row.className = 'scene-tree-row';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'scene-tree-toggle';
    toggle.textContent = open ? '▾' : '▸';
    toggle.title = open ? 'Replier' : 'Déplier';
    toggle.onclick = event => {
      event.stopPropagation();
      if (open) expanded.add('global-light:closed');
      else expanded.delete('global-light:closed');
      render(true);
    };
    const label = document.createElement('span');
    label.className = 'scene-tree-label';
    label.textContent = 'Lumière du niveau';
    markLight(li, '');
    // One row for the light of the level (ambience, suns, shadow sun: set in the inspector's place),
    // then every light source of the level (lot LUMIERE-1, greg's notes 13 and 14).
    const sources = room.entities.filter(entity => entity.mechanism?.type === 'light');
    const tag = document.createElement('span');
    tag.className = 'scene-tree-kind';
    tag.textContent = `${room.lighting?.sun ? 'Soleil à ombre · ' : ''}${sources.length} source${sources.length > 1 ? 's' : ''}`;
    row.append(toggle, treeMark('sun', 'Lumière'), label, tag);
    row.title = 'La base de toutes les pièces (ciel, soleils, ombres), réglée dans l’inspecteur ; dessous, toutes les lampes du niveau';
    row.onclick = () => { if (level?.showLight) level.showLight(''); else onLight('ambient'); };
    li.append(row);
    if (open) {
      const group = document.createElement('ul');
      group.setAttribute('role', 'group');
      for (const source of sources) group.append(lightRow(`light-source:${source.id}`, source.label, source.mechanism?.type === 'light' && source.mechanism.on === false ? 'Lampe · éteinte' : 'Lampe', () => editor.select(source.id)));
      if (!sources.length) group.append(lightRow('light-source:none', 'Aucune lampe', 'Outils › Architecture › Lampes', () => undefined));
      li.append(group);
    }
    return li;
  }

  function render(force = false) {
    if (renaming) return;
    const room = editor.editing ? editor.document : undefined;
    hint.hidden = Boolean(room);
    actions.hidden = help.hidden = filterLabel.hidden = !room;
    if (!room) {
      tree.replaceChildren();
      marks.length = 0;
      shown = '';
      return;
    }
    const active = editor.selection?.id;
    chosen = { selected: new Set(editor.selectedIds), active };
    // The branch holding the active object opens (its ancestors), the rest keeps its state.
    const byId = new Map(room.entities.map(entity => [entity.id, entity]));
    for (let parent = active ? byId.get(active)?.parent : undefined, depth = 0; parent && depth < 16; parent = byId.get(parent)?.parent, depth++) expanded.add(parent);
    const query = filter.value.trim().toLowerCase();
    const rooms = query ? undefined : planRoomGroups(room);
    // What stands outside every room: its own group, so that nothing is left at the root.
    const grouped = rooms && new Set([...rooms.groups.flatMap(item => item.members), ...rooms.shared]);
    const outside = grouped ? room.entities.filter(entity => !grouped.has(entity.id)).map(entity => entity.id) : [];
    if (!query) {
      // Revealed once the tree shows salles (a choice made in a search opens its salle afterwards).
      const reveal = active !== revealed ? active : undefined;
      revealed = active;
      if (reveal && rooms) {
        // The room of the active object opens so it can be seen.
        const open = rooms.groups.find(item => item.members.includes(reveal));
        if (open) expanded.add(`room:${open.id}`);
        if (rooms.shared.includes(reveal)) expanded.add('room:shared');
        if (outside.includes(reveal)) expanded.add('room:outside');
      } else if (reveal) expanded.delete('room:salle:closed');
    }
    // What the rows say. An object moved within its room changes none of them: the tree stays.
    const key = JSON.stringify([
      filter.value, room.title, [...expanded], rooms ?? null, room.floorPlan?.rooms.map(item => item.light ?? '') ?? null,
      room.entities.map(entity => [entity.id, entity.label, entity.parent ?? '', kind(entity), meshKind(entity), entity.structure ?? '', editor.isHidden(entity.id), entity.structure ? editor.isLocked(entity.id) : false, entity.mechanism?.type === 'light' && entity.mechanism.on === false]),
      Boolean(room.lighting?.fill), room.lighting?.sun ?? true, room.objectives?.steps.length ?? 0,
      (room.routes ?? []).map(route => [route.id, route.profile, (route as { style?: unknown }).style ?? '']),
      bareOpenings(room).map(door => [door.id, door.kind, doorRooms(room.floorPlan!, door)]), notesOf(room),
      room.entities.some(entity => entity.mechanism?.type === 'capsule' && entity.mechanism.start),
    ]);
    const choice = JSON.stringify([[...chosen.selected], active, Boolean(level?.robotShown?.()), level?.lightShown?.() ?? null]);
    if (!force && key === shown) {
      if (choice === marked) return;
      marked = choice;
      for (const paint of marks) paint();
      tree.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
      return;
    }
    shown = key;
    marked = choice;
    marks.length = 0;
    if (query) {
      // Search: a flat list of the matching objects (name or id).
      const found = room.entities.filter(entity => `${entity.label} ${entity.id}`.toLowerCase().includes(query));
      tree.replaceChildren(...found.map(entity => item({ entity, children: [] })));
    } else if (rooms) {
      // Floor plan: one node per room (its walls, floor, ceiling and content), shared walls,
      // then what stands outside every room.
      tree.replaceChildren(levelRoot(room, [robot(), globalLight(room),
        ...rooms.groups.map(item => group(item.id, item.label, 'Pièce', item.members, room, `plan-floor-${item.id}`)),
        ...(rooms.shared.length ? [group('shared', 'Murs partagés', 'Murs', rooms.shared, room)] : []),
        ...(outside.length ? [group('outside', 'Hors des pièces', 'Divers', outside, room)] : [])]));
    } else {
      // No floor plan: the document is one salle, open unless the author closed it.
      tree.replaceChildren(levelRoot(room, [robot(), globalLight(room),
        group('salle', room.title || 'Salle', 'Salle', room.entities.map(entity => entity.id), room, undefined, true)]));
    }
    tree.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  root.querySelector<HTMLButtonElement>('[data-tree-expand]')!.onclick = () => {
    for (const entity of editor.document?.entities ?? []) if (editor.document!.entities.some(child => child.parent === entity.id)) expanded.add(entity.id);
    // Rooms of the floor plan too.
    const rooms = editor.document ? planRoomGroups(editor.document) : undefined;
    for (const item of rooms?.groups ?? []) expanded.add(`room:${item.id}`);
    if (rooms?.shared.length) expanded.add('room:shared');
    expanded.add('room:outside');
    expanded.delete('room:salle:closed');
    render(true);
  };
  root.querySelector<HTMLButtonElement>('[data-tree-collapse]')!.onclick = () => {
    // Everything closes but the salle of a document without plan (its objects stay listed).
    expanded.clear();
    render(true);
  };
  root.querySelector<HTMLButtonElement>('[data-tree-infer]')!.onclick = onInfer;
  // Ceilings: those of a floor plan, and any wide thin slab up high (closed rooms).
  const stop = editor.onChange(() => render());
  return { render: () => render(true), dispose: stop };
}
