import { sceneTree, type TreeNode } from '../content/hierarchy';
import type { Entity } from '../content/room';
import type { mountSandboxEditor } from './sandbox-editor';

type Editor = ReturnType<typeof mountSandboxEditor>;

export const sceneTreeMarkup = `
  <div class="scene-tree" data-scene-tree hidden>
    <p class="hint" data-tree-hint>Passez en « Éditer » pour voir l’arborescence de la salle.</p>
    <div class="scene-tree-actions" data-tree-actions hidden>
      <button type="button" data-tree-infer title="Relie chaque objet libre à ce qui le porte : sol, table, mur, plafond">Lier par contact</button>
      <button type="button" data-tree-expand>Tout déplier</button>
      <button type="button" data-tree-collapse>Tout replier</button>
    </div>
    <p class="hint" data-tree-help hidden>Clic : choisir · Maj+clic : ajouter · <kbd>K</kbd> lie la sélection à l’objet actif (le dernier choisi), <kbd>Maj</kbd>+<kbd>K</kbd> la délie.</p>
    <ul role="tree" aria-label="Arborescence de la salle" data-tree-root></ul>
  </div>`;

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
export function mountSceneTree(root: HTMLElement, editor: Editor, onInfer: () => void) {
  const tree = root.querySelector<HTMLElement>('[data-tree-root]')!;
  const hint = root.querySelector<HTMLElement>('[data-tree-hint]')!;
  const actions = root.querySelector<HTMLElement>('[data-tree-actions]')!;
  const help = root.querySelector<HTMLElement>('[data-tree-help]')!;
  const expanded = new Set<string>();
  let shown = '';

  function item(node: TreeNode, selected: ReadonlySet<string>, active: string | undefined): HTMLLIElement {
    const li = document.createElement('li');
    li.setAttribute('role', 'treeitem');
    li.dataset.treeItem = node.entity.id;
    li.setAttribute('aria-selected', String(selected.has(node.entity.id)));
    if (node.entity.id === active) li.dataset.active = 'true';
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
    label.textContent = node.entity.label;
    const tag = document.createElement('span');
    tag.className = 'scene-tree-kind';
    tag.textContent = node.children.length ? `${kind(node.entity)} · ${node.children.length}` : kind(node.entity);
    row.append(toggle, label, tag);
    row.onclick = event => {
      if (event.shiftKey) editor.toggle(node.entity.id);
      else editor.select(node.entity.id);
    };
    li.append(row);
    if (node.children.length && expanded.has(node.entity.id)) {
      const group = document.createElement('ul');
      group.setAttribute('role', 'group');
      for (const child of node.children) group.append(item(child, selected, active));
      li.append(group);
    }
    return li;
  }

  function render(force = false) {
    const room = editor.editing ? editor.document : undefined;
    hint.hidden = Boolean(room);
    actions.hidden = help.hidden = !room;
    if (!room) {
      tree.replaceChildren();
      shown = '';
      return;
    }
    const selected = new Set(editor.selectedIds);
    const active = editor.selection?.id;
    // The branch holding the active object opens (its ancestors), the rest keeps its state.
    const byId = new Map(room.entities.map(entity => [entity.id, entity]));
    for (let parent = active ? byId.get(active)?.parent : undefined, depth = 0; parent && depth < 16; parent = byId.get(parent)?.parent, depth++) expanded.add(parent);
    const key = `${JSON.stringify(room.entities.map(entity => [entity.id, entity.label, entity.parent ?? '']))}|${[...selected].join(',')}|${[...expanded].join(',')}`;
    if (!force && key === shown) return;
    shown = key;
    tree.replaceChildren(...sceneTree(room.entities).map(node => item(node, selected, active)));
    tree.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  root.querySelector<HTMLButtonElement>('[data-tree-expand]')!.onclick = () => {
    for (const entity of editor.document?.entities ?? []) if (editor.document!.entities.some(child => child.parent === entity.id)) expanded.add(entity.id);
    render(true);
  };
  root.querySelector<HTMLButtonElement>('[data-tree-collapse]')!.onclick = () => {
    expanded.clear();
    render(true);
  };
  root.querySelector<HTMLButtonElement>('[data-tree-infer]')!.onclick = onInfer;
  const stop = editor.onChange(() => render());
  return { render: () => render(true), dispose: stop };
}
