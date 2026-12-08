import { kitAssetIds, type KitAssetId } from '../../content/asset-kit';
import { kitAssets } from '../../content/kit-catalog';
import { industrialPalette, type AssetNode } from '../../content/mesh-asset';
import { primitiveDefaults, primitives, type PrimitiveId } from '../../geometry/primitives';
import type { StoredModel } from '../../loading/model-store';
import { describeError } from '../../content/validation-messages';
import { button, h } from '../terminal-editor/dom';
import type { MeshEditorModel } from './model';
import type { AssetLibrary } from './persistence';

/**
 * Left column of the Meshs atelier (docs/53 § 5.1–5.2): the library (primitives with their
 * parameters, profiles, mechanical parts, the AGI-R kit, « Mes créations », imported models,
 * industrial materials), searchable, above the tree of the asset's elements.
 */
export interface LibraryActions {
  open(id: string): Promise<void>;
  reference(id: string): void;
  editModel(model: StoredModel): Promise<void>;
  status(text: string): void;
  /** The atelier's own yes/no box (docs/59 § 3.2). */
  confirm(title: string, text: string, yes: string): Promise<boolean>;
  /** A piece of the assembly in a tab of its own (docs/59 § 4.3): a mesh, or the asset it references. */
  editPiece(node: string): void;
}

const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

export function mountLibrary(model: MeshEditorModel, library: AssetLibrary, actions: LibraryActions) {
  const search = h('input', { type: 'search', placeholder: 'Chercher…' });
  search.setAttribute('aria-label', 'Chercher dans la bibliothèque');
  const params = h('div', { className: 'mesh-params' });
  params.dataset.meshParams = '';
  const sections = h('div', { className: 'mesh-library-sections' });
  const tree = h('ul', { className: 'mesh-tree', role: 'tree', ariaLabel: 'Éléments de l’asset' });
  tree.dataset.meshTree = '';
  const element = h('aside', { className: 'mesh-left', ariaLabel: 'Bibliothèque et éléments' },
    h('div', { className: 'mesh-library' }, h('h3', { textContent: 'Bibliothèque' }), search, sections),
    h('div', { className: 'mesh-tree-box' }, h('h3', { textContent: 'Éléments' }), tree));
  const open = new Set(['primitives']);
  let chosen: PrimitiveId | undefined;
  let values: Record<string, number> = {};
  let models: StoredModel[] = [];

  function section(id: string, title: string, items: HTMLElement[], count = items.length) {
    const query = search.value.trim().toLowerCase();
    const shown = query ? items.filter(item => (item.dataset.search ?? item.textContent ?? '').toLowerCase().includes(query)) : items;
    const box = h('details', { className: 'mesh-section', open: open.has(id) || !!query }, h('summary', { textContent: `${title} (${query ? shown.length : count})` }), h('div', { className: 'mesh-items' }, ...shown));
    box.dataset.meshSection = id;
    box.addEventListener('toggle', () => { if (box.open) open.add(id); else open.delete(id); });
    return box;
  }

  function item(label: string, action: () => void, title?: string, data?: Record<string, string>) {
    const control = button(label, action, title, data);
    control.className = 'mesh-item';
    control.dataset.search = label;
    return control;
  }

  /** The parameters of the chosen primitive, then « Ajouter ». */
  function drawParams() {
    if (!chosen) { params.replaceChildren(); params.remove(); return; }
    const spec = primitives[chosen];
    const fields = spec.params.map(param => {
      const control = h('input', { type: 'number', min: String(param.min), max: String(param.max), step: String(param.step), value: String(values[param.key] ?? param.value) });
      control.setAttribute('aria-label', param.label);
      control.dataset.meshParam = param.key;
      control.onchange = () => { values[param.key] = Number(control.value); };
      return h('label', { className: 'mesh-field' }, h('span', { textContent: param.label }), control);
    });
    const add = button('Ajouter', () => model.addPrimitive(chosen!, values), `Ajouter ${spec.label} avec ces paramètres, posé au sol`, { meshAddPrimitive: '' });
    add.className = 'primary';
    params.replaceChildren(h('strong', { textContent: spec.label }), ...fields, h('div', { className: 'mesh-row' }, add, button('×', () => { chosen = undefined; drawParams(); }, 'Fermer les paramètres')));
    // Below the list of its section: choosing an item never moves the items above the pointer.
    sections.querySelector(`[data-mesh-section="${spec.family}"]`)?.append(params);
  }

  function primitiveItems(family: 'primitives' | 'profiles' | 'mechanical') {
    return (Object.keys(primitives) as PrimitiveId[]).filter(id => primitives[id].family === family).map(id => item(primitives[id].label, () => {
      chosen = id;
      values = primitiveDefaults(id);
      drawParams();
    }, `${primitives[id].label} : régler ses paramètres puis « Ajouter » (double-clic : ajouter tel quel)`, { meshPrimitive: id }));
  }

  async function addKit(id: KitAssetId) {
    try {
      // Decor objects of the kit load on demand (ADR 0106): this one first, if it is not yet.
      const [{ editableFromKit }, { loadKitAssets }] = await Promise.all([import('../../rendering/mesh-asset/kit-source'), import('../../rendering/kit/decor-lots')]);
      await loadKitAssets([id]);
      const made = editableFromKit(id, hex(model.color));
      model.addKit(made.mesh, made.label, made.indicator);
    } catch (error) {
      actions.status(describeError(error));
    }
  }

  /** Rare actions on a saved asset, folded: copy, previous revision, removal (never silent). */
  function menu(id: string, previous: boolean) {
    const run = (action: () => Promise<string>) => () => void action().then(text => { actions.status(text); draw(); }, error => actions.status(describeError(error)));
    const label = () => library.get(id)?.asset.label ?? id;
    const body = h('div', { className: 'mesh-menu-body' },
      button('Copie indépendante', run(async () => `« ${(await library.duplicate(id)).asset.label} » créé.`), 'Nouvel asset, copie de celui-ci (nouvel identifiant)', { meshCopyAsset: '' }),
      ...(previous ? [button('Version précédente', run(async () => `« ${label()} » revient à la révision ${(await library.restorePrevious(id)).asset.revision}.`), 'Remettre la révision enregistrée avant la dernière', { meshPreviousAsset: '' })] : []),
      button('Supprimer…', run(async () => {
        const name = label();
        if (!(await actions.confirm('Supprimer un asset', `Supprimer « ${name} » de « Mes créations » ? Ses modèles publiés restent dans le catalogue.`, 'Supprimer'))) return 'Suppression annulée.';
        await library.remove(id);
        return `« ${name} » supprimé ; ses modèles publiés restent dans le catalogue.`;
      }), 'Supprimer (refusé si un autre asset le référence)', { meshDeleteAsset: '' }));
    const details = h('details', { className: 'mesh-menu' }, h('summary', { textContent: '⋯', title: 'Autres actions' }), body);
    return details;
  }

  function draw() {
    const kit = kitAssetIds.map(id => item(kitAssets[id].label, () => void addKit(id), `${kitAssets[id].label} (${kitAssets[id].category}) : une copie éditable, au sol`, { meshKit: id }));
    const mine = library.list.map(record => {
      const row = h('div', { className: 'mesh-asset-row' },
        record.picture ? h('img', { src: record.picture, alt: '', width: 32, height: 32 }) : h('span', { className: 'mesh-thumb' }),
        h('span', { textContent: `${record.asset.label} · r${record.asset.revision}`, title: `${record.asset.label} — révision ${record.asset.revision}${record.asset.published.length ? `, publié ${record.asset.published.length} fois` : ''}` }),
        button('Ouvrir', () => void actions.open(record.id), `Éditer « ${record.asset.label} »`),
        button('Insérer', () => actions.reference(record.id), `Référencer « ${record.asset.label} » dans l’asset ouvert (il suivra ses révisions)`),
        menu(record.id, !!record.previous));
      row.dataset.search = record.asset.label;
      row.dataset.meshAsset = record.id;
      return row;
    });
    const imported = models.map(stored => {
      const row = item(stored.label, () => void actions.editModel(stored), `Modifier une copie éditable de « ${stored.label} » (le modèle d’origine ne change pas)`, { meshModel: stored.id });
      return row;
    });
    const swatches = industrialPalette.map(entry => {
      const swatch = button('', () => {
        model.color = entry.color;
        model.report(`Couleur : ${entry.label}.`);
      }, `${entry.label} (rugosité ${entry.roughness}, métal ${entry.metalness})`, { meshSwatch: hex(entry.color) });
      swatch.className = 'mesh-swatch';
      swatch.style.background = hex(entry.color);
      swatch.dataset.search = entry.label;
      return swatch;
    });
    const primitivesSection = section('primitives', 'Primitives', primitiveItems('primitives'));
    for (const control of primitivesSection.querySelectorAll<HTMLButtonElement>('[data-mesh-primitive]')) {
      control.ondblclick = () => model.addPrimitive(control.dataset.meshPrimitive as PrimitiveId);
    }
    sections.replaceChildren(
      primitivesSection,
      section('profiles', 'Profilés', primitiveItems('profiles')),
      section('mechanical', 'Pièces mécaniques', primitiveItems('mechanical')),
      section('kit', 'Kit AGI-R', kit),
      section('mine', 'Mes créations', mine),
      section('models', 'Modèles importés', imported),
      section('materials', 'Matériaux industriels', [h('div', { className: 'mesh-swatches' }, ...swatches)], swatches.length),
    );
    if (chosen) drawParams();
  }

  /** The elements of the asset, as a tree (indent = depth), with visibility and lock. */
  function drawTree() {
    const { asset, selection } = model;
    const rows: HTMLElement[] = [];
    const visit = (parent: string | undefined, depth: number) => {
      for (const node of asset.nodes.filter(item => item.parent === parent)) {
        rows.push(treeRow(node, depth, selection.nodes.includes(node.id), node.id === selection.active));
        if (node.kind === 'group') visit(node.id, depth + 1);
      }
    };
    visit(undefined, 0);
    tree.replaceChildren(...(rows.length ? rows : [h('li', { className: 'mesh-empty', textContent: 'Asset vide : ajoutez une primitive ou un élément du kit.' })]));
  }

  function treeRow(node: AssetNode, depth: number, selected: boolean, active: boolean) {
    const kind = node.kind === 'group' ? '▸' : node.collider ? '▢' : node.asset ? '⧉' : node.link ? '⛓' : '◆';
    const meta = node.kind === 'group' ? 'groupe' : node.collider ? 'collision' : node.asset ? 'référence' : node.link ? 'copie liée' : `${model.meshOf(node.id)?.faces.length ?? 0} faces`;
    const name = h('button', { type: 'button', className: 'mesh-tree-name', textContent: `${kind} ${node.label}`, title: `${node.label} — ${meta}` });
    name.onclick = event => model.select([node.id], event.shiftKey || event.ctrlKey || event.metaKey);
    const eye = button(node.hidden ? '◌' : '●', () => model.setVisible(node.id, !node.hidden), node.hidden ? 'Afficher' : 'Masquer');
    eye.setAttribute('aria-pressed', String(!node.hidden));
    const lock = button(node.locked ? '🔒' : '·', () => model.setLocked(node.id, !node.locked), node.locked ? 'Déverrouiller' : 'Verrouiller');
    lock.setAttribute('aria-pressed', String(!!node.locked));
    // In an assembly, a piece opens in a tab of its own (its mesh), a reference opens its asset.
    const pieces = model.asset.nodes.filter(item => item.kind === 'mesh' && !item.collider).length;
    const alone = node.kind === 'mesh' && !node.collider && (node.asset || pieces > 1)
      ? button('✎', () => actions.editPiece(node.id), node.asset ? `Ouvrir l’asset « ${node.label} » dans un onglet` : `Modifier « ${node.label} » seule, dans un onglet (puis « Rendre à l’assemblage »)`, { meshEditPiece: node.id })
      : h('span');
    const row = h('li', { role: 'treeitem', className: 'mesh-tree-row' }, name, h('span', { className: 'mesh-tree-meta', textContent: meta }), alone, eye, lock);
    row.style.paddingLeft = `${4 + depth * 12}px`;
    row.setAttribute('aria-selected', String(selected));
    row.dataset.meshNode = node.id;
    if (active) row.dataset.active = 'true';
    return row;
  }

  search.oninput = () => draw();
  return {
    element,
    async refresh() {
      await library.reload().catch(() => []);
      models = await import('../../loading/model-store').then(module => module.listModels()).catch(() => []);
      draw();
    },
    draw,
    drawTree,
    /** Unfolds a section (« Mes créations » after a save) and draws the library again. */
    reveal(id: string) {
      open.add(id);
      draw();
    },
    /** Unfolds a section, scrolls to it and puts the focus in the search (welcome screen). */
    browse(id: string) {
      open.add(id);
      search.value = '';
      draw();
      sections.querySelector(`[data-mesh-section="${id}"]`)?.scrollIntoView({ block: 'start' });
      search.focus();
    },
  };
}
