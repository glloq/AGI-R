import { assetFamilies, type AssetFamily, type AssetMaterial, type AssetNode } from '../../content/mesh-asset';
import { modelRoleLabels, modelRoles, type ModelRole } from '../../content/model-manifest';
import type { Vec3 } from '../../geometry/mesh';
import { button, check, choice, h, type Pair } from '../terminal-editor/dom';
import type { MeshEditorModel } from './model';

/**
 * Right column of the Meshs atelier (docs/49 § 5.3): what the mode acts on — the asset, the
 * element chosen (transform, links, references), the selection of faces or vertices, materials,
 * diagnostics with the measured draw calls, configuration and publication.
 */
export interface InspectorContext {
  measured(): { calls: number; triangles: number; frames: number };
  publish(): void;
  save(): void;
}

const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
const fromHex = (text: string) => Number.parseInt(text.replace('#', ''), 16) || 0;
const dot = (color: number) => {
  const span = h('span', { className: 'mesh-dot' });
  span.style.background = hex(color);
  return span;
};
const round = (value: number, digits = 4) => Math.round(value * 10 ** digits) / 10 ** digits;

function vector(label: string, value: readonly number[], change: (value: Vec3) => void, step: number, data: string) {
  const fields = value.map((item, k) => {
    const control = h('input', { type: 'number', step: String(step), value: String(round(item)) });
    control.setAttribute('aria-label', `${label} ${'XYZ'[k]}`);
    control.dataset.meshField = `${data}-${k}`;
    control.onchange = () => {
      const next = [...value] as Vec3;
      const number = Number(control.value.replace(',', '.'));
      if (!Number.isFinite(number)) return;
      next[k] = number;
      change(next);
    };
    return control;
  });
  return h('div', { className: 'mesh-field mesh-vector' }, h('span', { textContent: label }), ...fields);
}

function numberField(label: string, value: number, change: (value: number) => void, options: { step?: number; min?: number; max?: number; data?: string } = {}) {
  const control = h('input', { type: 'number', step: String(options.step ?? 0.01), value: String(round(value)) });
  if (options.min !== undefined) control.min = String(options.min);
  if (options.max !== undefined) control.max = String(options.max);
  control.setAttribute('aria-label', label);
  if (options.data) control.dataset.meshField = options.data;
  control.onchange = () => {
    const number = Number(control.value.replace(',', '.'));
    if (Number.isFinite(number)) change(number);
  };
  return h('label', { className: 'mesh-field' }, h('span', { textContent: label }), control);
}

function row(label: string, value: string, data?: string) {
  const output = h('output', { textContent: value });
  if (data) output.dataset.meshFact = data;
  return h('div', { className: 'mesh-fact' }, h('span', { textContent: label }), output);
}

function box(title: string, ...children: (Node | string)[]) {
  return h('section', { className: 'mesh-box' }, h('h4', { textContent: title }), ...children);
}

export function mountInspector(model: MeshEditorModel, context: InspectorContext) {
  const element = h('aside', { className: 'mesh-right', ariaLabel: 'Inspecteur de l’asset' });
  element.dataset.meshInspector = '';

  function assetBox() {
    const { asset } = model;
    const summary = model.summary();
    const label = h('input', { type: 'text', value: asset.label, maxLength: 40 });
    label.setAttribute('aria-label', 'Nom de l’asset');
    label.dataset.meshAssetLabel = '';
    label.onchange = () => model.configure({ label: label.value.trim() || 'Asset' });
    const families = (Object.keys(assetFamilies) as AssetFamily[]).map(id => [id, `${assetFamilies[id].label} (${assetFamilies[id].triangles.join('–')} tri.)`] as Pair);
    const budget = h('p', { className: `mesh-budget mesh-budget-${summary.budget.level}`, textContent: summary.budget.text });
    budget.dataset.meshBudget = summary.budget.level;
    return box('Asset',
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Nom' }), label),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Famille' }), choice(families, asset.family, value => model.configure({ family: value as AssetFamily }), 'Famille de l’asset')),
      row('Taille', `${summary.size.map(value => value.toFixed(2)).join(' × ')} m`, 'size'),
      row('Triangles', String(summary.triangles), 'triangles'),
      budget,
      ...(summary.missing.length ? [h('p', { className: 'mesh-warning', textContent: `Références introuvables : ${summary.missing.join(', ')}.` })] : []));
  }

  function nodeBox(node: AssetNode) {
    const name = h('input', { type: 'text', value: node.label, maxLength: 40 });
    name.setAttribute('aria-label', 'Nom de l’élément');
    name.dataset.meshNodeLabel = '';
    name.onchange = () => model.rename(node.id, name.value);
    const groups = model.asset.nodes.filter(item => item.kind === 'group' && item.id !== node.id).map(item => [item.id, item.label] as Pair);
    const parent = choice([['', '— racine —'], ...groups], node.parent ?? '', value => model.parent(node.id, value || undefined), 'Parent');
    const mesh = model.meshOf(node.id);
    const facts: HTMLElement[] = [];
    if (node.link) facts.push(h('p', { className: 'mesh-note', textContent: `Copie liée de « ${model.node(node.link)?.label ?? node.link} » : elle suit sa géométrie.` }), button('Rendre indépendant', () => model.independent()));
    if (node.asset) facts.push(h('p', { className: 'mesh-note', textContent: `Référence à un asset de « Mes créations » (révision ${node.asset.revision ?? 'dernière'}).` }));
    if (mesh) facts.push(row('Faces · sommets', `${mesh.faces.length} · ${new Set(mesh.faces.flatMap(face => face.verts)).size}`, 'node-faces'));
    if (node.protectedFaces?.length) facts.push(row('Faces protégées', String(node.protectedFaces.length), 'protected'));
    return box(node.kind === 'group' ? 'Groupe' : 'Élément',
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Nom' }), name),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Parent' }), parent),
      vector('Position (m)', node.position, value => model.transform(node.id, { position: value }, `pos-${node.id}`), 0.01, 'position'),
      vector('Rotation (°)', node.rotation, value => model.transform(node.id, { rotation: value }, `rot-${node.id}`), 5, 'rotation'),
      vector('Échelle', node.scale, value => model.transform(node.id, { scale: value.map(item => (Math.abs(item) < 0.001 ? 0.001 : item)) as Vec3 }, `scale-${node.id}`), 0.05, 'scale'),
      ...facts);
  }

  function selectionBox() {
    const mesh = model.activeMesh;
    if (!mesh) return box('Sélection', h('p', { className: 'mesh-note', textContent: 'Choisissez un mesh, puis ses points, arêtes ou faces (Tab passe de l’un à l’autre).' }));
    const { faces, vertices } = model.selection;
    const count = model.element === 'face' ? `${faces.length} face(s)` : model.element === 'edge' ? `${model.edges.length} arête(s)` : `${vertices.length} sommet(s)`;
    const move: Vec3 = [0, 0, 0];
    const scale: Vec3 = [1, 1, 1];
    const pivot = model.pivotOf(mesh);
    return box('Sélection',
      row('Choisi', count, 'selection'),
      row('Centre', pivot.map(value => value.toFixed(3)).join(' · '), 'pivot'),
      vector('Déplacer de (m)', move, value => model.moveElements(value), 0.01, 'move-elements'),
      vector('Échelle ×', scale, value => model.scaleElements(value), 0.1, 'scale-elements'),
      h('div', { className: 'mesh-row' }, ...([0, 1, 2] as const).map(axis => button(`↻ ${'XYZ'[axis]} 90°`, () => model.rotateElements(axis, 90), `Tourner la sélection de 90° autour de ${'XYZ'[axis]}`))));
  }

  function materialsBox() {
    const { asset } = model;
    const rows = asset.materials.map((material: AssetMaterial, index) => {
      const color = h('input', { type: 'color', value: hex(material.color) });
      color.setAttribute('aria-label', `Couleur de ${material.label}`);
      color.onchange = () => model.updateMaterial(index, { color: fromHex(color.value) });
      const label = h('input', { type: 'text', value: material.label, maxLength: 40 });
      label.setAttribute('aria-label', 'Nom du matériau');
      label.onchange = () => model.updateMaterial(index, { label: label.value.trim() || 'Matériau' });
      const uses = model.materialUses(index);
      const details = h('details', { className: 'mesh-material' },
        h('summary', {}, dot(material.color), `${material.label} · ${uses} face(s)`),
        h('div', { className: 'mesh-row' }, label, color),
        numberField('Rugosité', material.roughness, value => model.updateMaterial(index, { roughness: Math.min(1, Math.max(0, value)) }), { step: 0.05, min: 0, max: 1 }),
        numberField('Métal', material.metalness, value => model.updateMaterial(index, { metalness: Math.min(1, Math.max(0, value)) }), { step: 0.05, min: 0, max: 1 }),
        h('label', { className: 'mesh-field' }, h('span', { textContent: 'Lumineux' }), check(material.emissive !== undefined, on => model.updateMaterial(index, { emissive: on ? material.color : undefined }), 'Matériau lumineux (voyant, écran)')),
        h('div', { className: 'mesh-row' },
          button('Affecter', () => model.assignMaterial(index), 'Affecter ce matériau aux faces choisies'),
          button('Choisir ses faces', () => model.selectMaterial(index), 'Sélectionner les faces de ce matériau'),
          button('Supprimer', () => model.removeMaterial(index), 'Supprimer ce matériau (s’il n’est plus utilisé)')));
      details.dataset.meshMaterial = String(index);
      if (index === model.material) details.open = true;
      details.addEventListener('toggle', () => { if (details.open) model.material = index; });
      return details;
    });
    return box('Matériaux', ...rows,
      button('+ Matériau', () => model.addMaterial({ label: `Matériau ${asset.materials.length + 1}`, color: model.color, roughness: 0.7, metalness: 0.1 }), 'Nouveau matériau à la couleur courante'));
  }

  function diagnosticsBox() {
    const report = model.diagnostics();
    const measured = context.measured();
    const summary = model.summary();
    const facts = [
      row('Triangles (asset)', String(summary.triangles), 'triangles'),
      row('Matériaux utilisés', String(summary.materials), 'materials'),
      row('Appels de dessin (vue, mesurés)', String(measured.calls), 'calls'),
      row('Publié : appels de dessin', String(Math.max(1, summary.materials)), 'published-calls'),
    ];
    if (!report) return box('Diagnostic', ...facts, h('p', { className: 'mesh-note', textContent: 'Choisissez un mesh pour son diagnostic détaillé.' }));
    const problems: [string, number][] = [
      ['Bords ouverts', report.borderEdges], ['Arêtes non manifold', report.nonManifoldEdges], ['Normales incohérentes', report.flippedEdges],
      ['Faces dégénérées', report.degenerate.length], ['Faces non planes', report.nonPlanar.length], ['Sommets isolés', report.isolatedVertices], ['Sommets en double', report.duplicateVertices],
    ];
    return box('Diagnostic', ...facts,
      row('Mesh actif', `${report.faces} faces · ${report.triangles} tri. · ${report.vertices} sommets`, 'mesh'),
      row('Fermé', report.closed ? 'oui' : 'non', 'closed'),
      row('Mémoire GPU estimée', `${(report.bytes / 1024).toFixed(1)} Kio`, 'bytes'),
      ...problems.map(([label, value]) => row(label, String(value), label)),
      row('Faces sans UV', String(model.uvMissing()), 'uv-missing'));
  }

  function configureBox() {
    const { asset } = model;
    const roles = modelRoles.map(role => [role, role === 'articulated' ? `${modelRoleLabels[role]} — lot M10` : modelRoleLabels[role]] as Pair);
    const tags = h('input', { type: 'text', value: asset.tags.join(', ') });
    tags.setAttribute('aria-label', 'Étiquettes');
    tags.onchange = () => model.configure({ tags: [...new Set(tags.value.split(',').map(tag => tag.trim().slice(0, 24)).filter(Boolean))].slice(0, 12) });
    const published = asset.published.slice(-4).reverse().map(entry => h('li', { textContent: `r${entry.revision} → ${entry.model} · ${entry.at.slice(0, 16).replace('T', ' ')}` }));
    const publish = button('Publier dans le catalogue', () => context.publish(), 'Compiler (un appel de dessin par matériau) et ajouter au catalogue « Mes modèles »', { meshPublishSide: '' });
    publish.className = 'primary';
    return box('Configuration',
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Rôle en jeu' }), choice(roles, asset.config.role, value => model.configure({ config: { role: value as ModelRole } }), 'Rôle de l’objet en jeu')),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Solide' }), check(asset.config.solid, value => model.configure({ config: { solid: value } }), 'Le joueur et le robot le heurtent')),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Axe (levier, manivelle)' }), choice([['x', 'X'], ['y', 'Y'], ['z', 'Z']], asset.config.axis, value => model.configure({ config: { axis: value as 'x' | 'y' | 'z' } }), 'Axe de rotation')),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Étiquettes' }), tags),
      h('label', { className: 'mesh-field' }, h('span', { textContent: 'Statut' }), choice([['draft', 'Brouillon'], ['validated', 'Validé']], asset.status, value => model.configure({ status: value as 'draft' | 'validated' }), 'Statut')),
      h('p', { className: 'mesh-note', textContent: 'Collisions : la boîte de l’asset (P3 des modèles importés). Pièces mobiles, ancres et pivots dédiés : lot M10.' }),
      h('div', { className: 'mesh-row' }, button('Enregistrer', () => context.save(), 'Enregistrer une révision dans « Mes créations » (Ctrl+S)'), publish),
      ...(published.length ? [h('h5', { textContent: 'Publications' }), h('ul', { className: 'mesh-published' }, ...published)] : []));
  }

  function draw() {
    const node = model.active;
    const parts: HTMLElement[] = [assetBox()];
    switch (model.mode) {
      case 'assemble':
        if (node) parts.push(nodeBox(node));
        else parts.push(box('Élément', h('p', { className: 'mesh-note', textContent: 'Cliquez un élément dans la vue ou l’arborescence. Maj + glisser : sélection par rectangle.' })));
        break;
      case 'model':
        parts.push(selectionBox());
        if (node) parts.push(nodeBox(node));
        break;
      case 'paint':
        parts.push(materialsBox());
        break;
      case 'uv':
        parts.push(box('UV', row('Faces sans UV (élément)', String(model.uvMissing()), 'uv-missing'),
          h('p', { className: 'mesh-note', textContent: 'Projections boîte, plane et cylindrique sur la sélection (ou tout l’élément). Coutures et dépliage : lot M07 (non disponible).' })));
        break;
      case 'textures':
        parts.push(box('Textures', h('p', { className: 'mesh-note', textContent: 'Lot M08, non disponible : les textures importées restent appliquées dans « Construire ». Les UV préparées ici sont gardées.' })));
        break;
      case 'optimize':
        parts.push(diagnosticsBox());
        break;
      case 'configure':
        parts.push(configureBox());
        if (node && model.activeMesh) parts.push(box('Faces protégées', h('p', { className: 'mesh-note', textContent: 'Les faces d’indice (symboles, codes, repères) protégées ne sont jamais retirées, fusionnées ni simplifiées.' }),
          h('div', { className: 'mesh-row' }, button('Protéger la sélection', () => model.protect(true)), button('Libérer', () => model.protect(false)))));
        break;
    }
    // Inputs keep their focus when the panel is drawn again by their own change.
    const focused = document.activeElement instanceof HTMLElement && element.contains(document.activeElement) ? document.activeElement.dataset.meshField : undefined;
    element.replaceChildren(...parts);
    if (focused) element.querySelector<HTMLElement>(`[data-mesh-field="${focused}"]`)?.focus();
  }

  return { element, draw };
}
