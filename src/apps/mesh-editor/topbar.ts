import { KeptPrefs, MESH_PREFS_KEY } from '../kept-prefs';
import { BEVEL_SEGMENTS } from '../../geometry/bevel';
import type { DisplayMode } from '../../rendering/mesh-asset/viewport-scene';
import { button, h } from '../terminal-editor/dom';
import { icon } from '../icons';
import { mountUvWindow } from './uv-window';
import { editPivotShown, setEditPivotShown } from '../edit-pivot-pref';
import { pivotPresets, type PivotPreset } from '../../content/mesh-asset-parts';
import { subtree } from '../../content/mesh-asset';
import { MODEL_LIMITS } from '../../content/model-manifest';
import { meshModes, type ElementMode, type MeshEditorModel } from './model';
import type { PaletteSwatch } from '../../content/mesh-palette';
import type { MeshViewport } from './viewport';

/**
 * The tools of the Meshs atelier (docs/53 § 5.4, docs/106): the tools that fit the mode **and**
 * what is chosen, in a pane of their own (tab « Outils » of the left column), and the view
 * settings in the bar over the view. A tool that does not apply to the selection is not shown (a
 * short hint says what to choose); when the bar is too narrow, its least used settings go into « ⋯ ».
 *
 * Priorities: 1 the mode's main verbs and the view settings (folded last), 2 frequent,
 * 3 occasional. At equal priority, the last in the bar folds first.
 */
type Priority = 1 | 2 | 3;
interface Entry { readonly element: HTMLElement; readonly priority: Priority }

export function mountTopBar(model: MeshEditorModel, viewport: MeshViewport, hooks: { separateToTab(): void; duplicateHere?(): void; paste?(): void; /** The view, for the windows over it. */ stage?: HTMLElement } = { separateToTab() { /* no tabs */ } }) {
  const bar = h('div', { className: 'editor-topbar mesh-topbar', role: 'toolbar', ariaLabel: 'Réglages de la vue' });
  bar.dataset.meshViewBar = '';
  // The tools of the mode: a pane of their own (tab « Outils » of the left column, docs/106), all
  // shown, one group per line; the bar over the view keeps the view's settings.
  const panel = h('div', { className: 'mesh-tools-panel', role: 'toolbar', ariaLabel: 'Outils du mode' });
  panel.setAttribute('aria-orientation', 'vertical');
  panel.dataset.meshTools = '';
  const panelTitle = h('h4', { className: 'mesh-tools-title' });
  const panelLead = h('p', { className: 'mesh-tools-lead' });
  const more = h('details', { className: 'mesh-more' });
  const moreBody = h('div', { className: 'mesh-more-body', role: 'group', ariaLabel: 'Autres outils' });
  more.append(h('summary', { textContent: '⋯', title: 'Autres outils (la barre est trop étroite pour tous)' }), moreBody);
  more.dataset.meshMore = '';

  // ——— Inputs kept between redraws (their values are the author's) ———
  const numberInput = (value: number, label: string, step: number, data: string) => {
    const control = h('input', { type: 'number', value: String(value), step: String(step) });
    control.setAttribute('aria-label', label);
    control.title = label;
    control.dataset.meshTool = data;
    control.className = 'mesh-number';
    return control;
  };
  const extrudeDistance = numberInput(0.05, 'Distance d’extrusion (m)', 0.01, 'extrude-distance');
  const insetAmount = numberInput(0.02, 'Retrait de l’inset (m)', 0.005, 'inset-amount');
  const weldDistance = numberInput(0.001, 'Distance de soudure (m)', 0.001, 'weld-distance');
  const arrayCount = numberInput(3, 'Nombre de copies', 1, 'array-count');
  const arrayStep = numberInput(0.5, 'Pas (m) en X', 0.05, 'array-step');
  const uvDensity = numberInput(1, 'Densité UV (répétitions par mètre)', 0.25, 'uv-density');
  const subdivideCuts = numberInput(1, 'Coupes par arête', 1, 'subdivide-cuts');
  const bevelWidth = numberInput(0.02, 'Largeur du biseau (m)', 0.005, 'bevel-width');
  bevelWidth.min = '0';
  const bevelSegments = numberInput(1, 'Segments du biseau : 1 = chanfrein plat, plus = arrondi', 1, 'bevel-segments');
  bevelSegments.min = '1';
  bevelSegments.max = String(BEVEL_SEGMENTS);
  const segmentsOf = () => Math.min(BEVEL_SEGMENTS, Math.max(1, Math.round(value(bevelSegments, 1))));
  const brushRadius = numberInput(0, 'Rayon du pinceau (m) : 0 = la face ou le point sous le pointeur', 0.01, 'brush-radius');
  brushRadius.min = '0';
  brushRadius.max = '1';
  brushRadius.onchange = () => {
    model.setBrushRadius(value(brushRadius, 0));
    brushRadius.value = String(model.brushRadius);
  };
  const loopCutAt = numberInput(Math.round(model.loopCutAt * 100), 'Position de la coupe en boucle (%), le long de l’anneau ; juste après une coupe, la déplace', 5, 'loop-cut-at');
  loopCutAt.min = '5';
  loopCutAt.max = '95';
  loopCutAt.onchange = () => {
    model.setLoopCutPosition(value(loopCutAt, 50) / 100);
    loopCutAt.value = String(Math.round(model.loopCutAt * 100));
  };
  const loopCutCount = numberInput(model.loopCutCount, 'Nombre de boucles de la coupe, régulièrement espacées (1 à 16 ; avec l’outil Coupe en boucle : la molette) ; juste après une coupe, la refait', 1, 'loop-cut-count');
  loopCutCount.min = '1';
  loopCutCount.max = '16';
  loopCutCount.onchange = () => {
    model.setLoopCutCount(value(loopCutCount, 1));
    loopCutCount.value = String(model.loopCutCount);
  };
  const loopCutSpread = numberInput(Math.round(model.loopCutSpread * 100), 'Écart des boucles (%) : la part de l’arête sur laquelle plusieurs boucles se répartissent, centrées sur « Position » (100 : toute l’arête) ; juste après une coupe, la refait', 5, 'loop-cut-spread');
  loopCutSpread.min = '5';
  loopCutSpread.max = '100';
  loopCutSpread.onchange = () => {
    model.setLoopCutSpread(value(loopCutSpread, 100) / 100);
    loopCutSpread.value = String(Math.round(model.loopCutSpread * 100));
  };
  // « Glisser »: the chosen edges slide while the slider moves (one undo step); released, it is back at 0.
  const slide = h('input', { type: 'range', min: '-95', max: '95', step: '5', value: '0' });
  slide.setAttribute('aria-label', 'Glisser les arêtes choisies le long de leurs voisines (%, le signe choisit le côté)');
  slide.title = 'Glisser les arêtes choisies le long de leurs voisines : à gauche un côté, à droite l’autre ; relâché, le curseur revient à 0';
  slide.dataset.meshTool = 'slide';
  slide.className = 'mesh-slide';
  slide.oninput = () => model.slideEdges(value(slide, 0) / 100);
  slide.onchange = () => {
    model.endSlide();
    model.seal();
    slide.value = '0';
  };
  subdivideCuts.min = '1';
  subdivideCuts.max = '16';
  const paintColor = h('input', { type: 'color', title: 'Couleur de peinture' });
  paintColor.setAttribute('aria-label', 'Couleur de peinture');
  paintColor.dataset.meshTool = 'paint-color';
  paintColor.onchange = () => model.setColor(Number.parseInt(paintColor.value.slice(1), 16));
  const value = (input: HTMLInputElement, fallback: number) => (Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : fallback);

  // Amounts kept from one visit to the next (docs/53 § 7.8): each field gets its kept value
  // within its bounds, and keeps what it shows once its own change (and its normalising) is done.
  const prefs = new KeptPrefs(MESH_PREFS_KEY);
  const bound = (text: string, fallback: number) => (text === '' ? fallback : Number(text));
  for (const field of [extrudeDistance, insetAmount, weldDistance, arrayCount, arrayStep, uvDensity, subdivideCuts, bevelWidth, bevelSegments, brushRadius, loopCutAt, loopCutCount, loopCutSpread]) {
    const key = field.dataset.meshTool!;
    const kept = prefs.number(key, Number(field.value), bound(field.min, -Infinity), bound(field.max, Infinity));
    field.value = String(kept);
    field.addEventListener('change', () => { if (Number.isFinite(field.valueAsNumber)) prefs.set(key, field.valueAsNumber); });
  }
  // The settings the model holds follow their fields (no cut was made yet: nothing is redone).
  model.setLoopCutCount(value(loopCutCount, 1));
  model.setLoopCutSpread(value(loopCutSpread, 100) / 100);
  model.setLoopCutPosition(value(loopCutAt, 50) / 100);
  model.setBrushRadius(value(brushRadius, 0));

  // ——— The bar over the view, left to right (greg, 2026-12-22): what is chosen (point, edge, face),
  // projection, camera pivot, grid, frame, see-through, display ———
  /** A button that only shows its icon: its name for screen readers, its help as a tooltip. */
  function iconButton(name: Parameters<typeof icon>[0], label: string, title: string, run: () => void) {
    const control = button('', () => { run(); viewport.focus(); }, title);
    control.innerHTML = icon(name);
    control.classList.add('has-icon');
    control.setAttribute('aria-label', label);
    return control;
  }
  /** What the view shows (one of four, always seen): the game's look, edges, UV squares, normals. */
  let shownDisplay: DisplayMode = 'solid';
  const displays = ([
    ['solid', 'viewGame', 'Jeu', 'Affichage « Jeu » : les couleurs et les matières, comme dans le jeu'],
    ['wire', 'viewWire', 'Filaire', 'Affichage « Filaire » : les arêtes de tous les éléments, les surfaces presque effacées'],
    ['checker', 'viewChecker', 'Damier UV', 'Affichage « Damier UV » : des carreaux réguliers montrent où une image serait étirée (carreaux orange : l’élément n’a pas encore d’UV)'],
    ['normals', 'viewNormals', 'Normales', 'Affichage « Normales » : une couleur par orientation ; une face à l’envers disparaît'],
  ] as const).map(([mode, name, label, title]) => {
    const control = iconButton(name, label, title, () => showDisplay(mode));
    control.dataset.meshDisplayOf = mode;
    return control;
  });
  const display = h('span', { className: 'mesh-segment', role: 'group', ariaLabel: 'Affichage' }, ...displays);
  function showDisplay(mode: DisplayMode) {
    shownDisplay = mode;
    for (const control of displays) control.setAttribute('aria-pressed', String(control.dataset.meshDisplayOf === mode));
    viewport.display(mode);
  }
  const toggle = (label: string, title: string, data: string, on: boolean, change: (on: boolean) => void) => {
    const control = button(label, () => {
      const next = control.getAttribute('aria-pressed') !== 'true';
      control.setAttribute('aria-pressed', String(next));
      change(next);
    }, title, { [data]: '' });
    control.setAttribute('aria-pressed', String(on));
    return control;
  };
  /** A toggle of the bar shown by its icon. */
  const iconToggle = (name: Parameters<typeof icon>[0], label: string, title: string, data: string, on: boolean, change: (on: boolean) => void) => {
    const control = toggle('', title, data, on, next => { change(next); viewport.focus(); });
    control.innerHTML = icon(name);
    control.classList.add('has-icon');
    control.setAttribute('aria-label', label);
    return control;
  };
  const ortho = iconToggle('projPersp', 'Vue orthographique', 'Vue orthographique : sans perspective, pour mesurer et aligner (l’icône montre la vue en cours)', 'meshOrtho', false, on => {
    ortho.innerHTML = icon(on ? 'projOrtho' : 'projPersp');
    viewport.projection(on);
  });
  const xray = iconToggle('xray', 'Rayons X', 'Rayons X (Alt + Z) : voir à travers les surfaces ; un rectangle prend aussi les faces et points cachés', 'meshXray', false, on => viewport.xray(on));
  const paintMirror = toggle('Symétrie X', '', 'meshPaintMirror', model.paintMirror, on => model.setPaintMirror(on));
  const modelMirror = toggle('Symétrie X', '', 'meshModelMirror', model.modelMirror, on => model.setModelMirror(on));
  /** « Simplifier » (docs/53 § 7.3 octies): the share of triangles to keep, and the error allowed. */
  const simplifyRatio = h('select', { title: 'Part des triangles à garder (au plus) : la simplification s’arrête avant si l’écart permis serait dépassé' });
  simplifyRatio.setAttribute('aria-label', 'Triangles gardés');
  simplifyRatio.dataset.meshSimplifyRatio = '';
  for (const share of [75, 50, 25, 10]) simplifyRatio.append(h('option', { value: String(share / 100), textContent: `${share} %` }));
  const simplifyTolerance = h('select', { title: 'Écart permis avec la forme, en part de la taille de l’élément (sa diagonale)' });
  simplifyTolerance.setAttribute('aria-label', 'Écart permis');
  simplifyTolerance.dataset.meshSimplifyTolerance = '';
  for (const [share, label] of [[0.002, '0,2 %'], [0.01, '1 %'], [0.03, '3 %'], [0.08, '8 %']] as const) simplifyTolerance.append(h('option', { value: String(share), textContent: `écart ${label}` }));
  const simplifyChanged = () => {
    model.setSimplify(Number(simplifyRatio.value), Number(simplifyTolerance.value));
    prefs.set('simplify-ratio', model.simplifyRatio);
    prefs.set('simplify-tolerance', model.simplifyTolerance);
  };
  model.setSimplify(prefs.number('simplify-ratio', model.simplifyRatio, 0.05, 0.95), prefs.number('simplify-tolerance', model.simplifyTolerance, 0.001, 0.2));
  simplifyRatio.onchange = simplifyChanged;
  simplifyTolerance.onchange = simplifyChanged;
  /** The symmetry plane (X, Y or Z = 0), shared by Modélisation and Peinture (docs/53 § 7.3 sexies). */
  const mirrorAxis = h('select', { title: 'Plan de la symétrie : X = 0 (gauche et droite), Y = 0 (haut et bas), Z = 0 (avant et arrière)' });
  mirrorAxis.setAttribute('aria-label', 'Plan de la symétrie');
  mirrorAxis.dataset.meshMirrorAxis = '';
  for (const [value, label] of [['0', 'X'], ['1', 'Y'], ['2', 'Z']] as const) mirrorAxis.append(h('option', { value, textContent: label }));
  mirrorAxis.onchange = () => model.setMirrorAxis(Number(mirrorAxis.value) as 0 | 1 | 2);
  /** The toggles name the plane chosen. */
  const nameMirrors = () => {
    const n = model.mirrorName;
    mirrorAxis.value = String(model.mirrorAxis);
    paintMirror.textContent = `Symétrie ${n}`;
    paintMirror.title = `Symétrie ${n} : le pinceau et le remplissage peignent aussi l’image de l’autre côté du plan ${n} = 0 de l’asset, sur le même élément ou sur un autre (un bras gauche peint aussi le droit)`;
    modelMirror.textContent = `Symétrie ${n}`;
    modelMirror.title = `Symétrie ${n} : déplacer, tourner, mettre à l’échelle, pousser, aplatir ou glisser des points déplace aussi leur image de l’autre côté du plan ${n} = 0 de l’élément (les points sur le plan y restent) ; les commandes qui changent la forme prennent aussi l’image du choix`;
  };
  nameMirrors();
  const isolate = iconToggle('isolate', 'Isoler', 'Isoler (/) : ne montrer que les éléments choisis (la vue seulement, l’asset ne change pas)', 'meshIsolate', false, on => {
    if (!viewport.isolate(on)) isolate.setAttribute('aria-pressed', 'false');
  });
  const grid = iconToggle('grid', 'Grille', 'Grille au sol (1 case = 10 cm à l’échelle 1)', 'meshGrid', true, on => viewport.grid(on));
  const pivot = iconToggle('pivot', 'Repère de la caméra', 'Repère de rotation de la caméra, montré pendant qu’elle bouge (réglage commun avec les niveaux)', 'meshPivot', editPivotShown(), on => setEditPivotShown(on));
  const frame = iconButton('fit', 'Cadrer', 'Cadrer la vue sur la sélection, ou sur l’asset si rien n’est choisi (F)', () => viewport.frame());
  frame.dataset.meshFrame = '';

  const act = (label: string, action: () => unknown, title: string, data: string) => button(label, () => { action(); viewport.focus(); }, title, { meshAction: data });
  const group = (...children: HTMLElement[]) => h('span', { className: 'mesh-group' }, ...children);
  /** « Cacher » the chosen faces (view only) and « Tout montrer » (docs/53 § 5.4 bis). */
  const hideGroup = (elements: number) => {
    const hidden = model.hiddenCount();
    const items = [
      ...(elements ? [act('Cacher', () => model.hideFaces(), 'Cacher les faces choisies (Maj + H) : la vue seulement, pour atteindre ce qu’elles couvrent ; l’asset ne change pas', 'hide-faces')] : []),
      ...(hidden ? [act(`Tout montrer (${hidden})`, () => model.revealFaces(), 'Montrer les faces cachées de l’élément (Alt + H)', 'reveal-faces')] : []),
    ];
    return items.length ? group(...items) : undefined;
  };
  /** « Agrandir » / « Réduire » the choice by one ring. */
  const growGroup = () => group(act('Agrandir', () => model.growSelection(true), 'Agrandir la sélection d’un rang : les voisins des points, arêtes ou faces choisis', 'select-grow'),
    act('Réduire', () => model.growSelection(false), 'Réduire la sélection d’un rang : retire ce qui touche le non-choisi', 'select-shrink'));
  const hint = (text: string) => {
    const element = h('span', { className: 'mesh-hint', textContent: text });
    element.dataset.meshHint = '';
    return element;
  };
  /** An icon button (its name for screen readers and as a tooltip). */
  const iconAct = (name: Parameters<typeof icon>[0], label: string, action: () => unknown, title: string, data: string) => {
    const control = act('', action, title, data);
    control.innerHTML = icon(name);
    control.classList.add('has-icon');
    control.setAttribute('aria-label', label);
    return control;
  };
  /** Point / Arête / Face: first in the bar where a click chooses them. */
  const elementSwitch = () => {
    const meta: Record<ElementMode, [Parameters<typeof icon>[0], string, string]> = {
      vertex: ['pick-vertex', 'Point', 'Choisir des points (sommets) — Tab passe au suivant'],
      edge: ['pick-edge', 'Arête', 'Choisir des arêtes (Alt + clic : une boucle ; Ctrl + Alt + clic : un anneau)'],
      face: ['pick-face', 'Face', 'Choisir des faces'],
    };
    const controls = (['vertex', 'edge', 'face'] as const).map(kind => {
      const [name, label, title] = meta[kind];
      const control = iconAct(name, label, () => {
        model.setElement(kind);
      }, title, `element-${kind}`);
      return { kind, control };
    });
    return {
      element: h('span', { className: 'mesh-segment', role: 'group', ariaLabel: 'Choisir des' }, ...controls.map(item => item.control)),
      sync() {
        for (const { kind, control } of controls) {
          control.setAttribute('aria-pressed', String(model.element === kind));
          // Edges are chosen to model and to cut seams (model.setMode turns them into faces elsewhere).
          control.hidden = model.uvOpen ? kind === 'vertex' : kind === 'edge' && model.mode !== 'model';
        }
      },
    };
  };

  /** Peinture: Point / Face / Élément — what the brush, the fill and « Peindre » colour. */
  const paintSwitch = () => {
    const segment = h('span', { className: 'mesh-segment', role: 'group', ariaLabel: 'Peindre' });
    const items: [string, Parameters<typeof icon>[0], string, string, boolean, () => void][] = [
      ['vertex', 'pick-vertex', 'Point', 'Peindre des points : couleurs par sommet, fondues sur les faces', !model.paintObject && model.element === 'vertex', () => { model.setPaintObject(false); model.setElement('vertex'); }],
      ['face', 'pick-face', 'Face', 'Peindre des faces', !model.paintObject && model.element !== 'vertex', () => { model.setPaintObject(false); model.setElement('face'); }],
      ['object', 'mesh', 'Élément', 'Peindre tout l’élément d’un coup', model.paintObject, () => model.setPaintObject(true)],
    ];
    for (const [id, name, label, title, pressed, run] of items) {
      const control = iconAct(name, label, run, title, `paint-${id}`);
      control.setAttribute('aria-pressed', String(pressed));
      segment.append(control);
    }
    return segment;
  };
  /** A row of colour swatches; the paint colour is pressed. */
  const swatches = (list: readonly PaletteSwatch[], label: string, kind: string) => {
    const row = h('span', { className: `mesh-paint-swatches is-${kind}`, role: 'group', ariaLabel: label });
    row.title = label;
    for (const swatch of list) {
      const name = `#${swatch.color.toString(16).padStart(6, '0')}`;
      const control = h('button', { type: 'button', className: 'mesh-paint-swatch' });
      control.style.setProperty('--swatch', name);
      control.dataset.meshPaintSwatch = name.slice(1);
      control.setAttribute('aria-label', `${swatch.label} (${name})`);
      control.title = kind === 'signal' ? `${swatch.label} — réservée aux témoins` : swatch.label;
      control.setAttribute('aria-pressed', String(model.color === swatch.color));
      control.onclick = () => { model.setColor(swatch.color); viewport.focus(); };
      row.append(control);
    }
    return row;
  };
  const paletteOnly = toggle('Palette du niveau', 'Palette du niveau seulement : la couleur de peinture est une des pastilles (une autre couleur est ramenée à la plus proche)', 'meshPaletteOnly', prefs.flag('palette-only', false), on => { model.setPaletteOnly(on); prefs.set('palette-only', on); });
  if (prefs.flag('palette-only', false)) model.setPaletteOnly(true);
  // Booleans (docs/53 § 7.3 septies): the tool is removed unless « Garder l’outil ».
  const keepTool = toggle('Garder l’outil', 'Garder l’outil : après le booléen, le second mesh reste en place (pour couper ailleurs)', 'meshBooleanKeep', model.keepBooleanTool, on => model.setKeepBooleanTool(on));

  /**
   * UV maps, an option of Apparence folded by default (greg, 2026-12-22; docs/181). Open, a click
   * chooses edges to cut, the seams show in red over the squares and « Dépliage » shows the pieces.
   */
  const uvBox = h('details', { className: 'mesh-uv-option' });
  uvBox.dataset.meshUv = '';
  const uvBody = h('div', { className: 'mesh-uv-body' });
  uvBox.append(h('summary', { textContent: 'UV (option)', title: 'Déplier l’élément pour y placer une image avec précision : à ne préparer que si l’objet en a besoin' }), uvBody);
  uvBox.ontoggle = () => model.setUvOpen(uvBox.open);
  // Made the first time it opens: its place is read from the view, which has no size before.
  let uvWindow: ReturnType<typeof mountUvWindow> | undefined;
  let uvShown = false;
  /** The view, the tool and the window follow the option, however it was opened or left. */
  function syncUv() {
    const open = model.uvOpen;
    uvBox.open = open;
    if (open === uvShown) return;
    uvShown = open;
    if (open) showDisplay('checker'); else if (shownDisplay === 'checker') showDisplay('solid');
    if (model.mode === 'paint') viewport.tools.setTool(open ? 'select' : 'brush');
    if (open) uvWindow ??= mountUvWindow(hooks.stage, model, material => viewport.zoneImage(material));
    uvWindow?.show(open);
  }
  function uvOption(ready: boolean) {
    if (!model.uvOpen) return uvBox;
    const project = (label: string, how: Parameters<typeof model.project>[0], title: string, data: string) => act(label, () => model.project(how, value(uvDensity, 1)), title, data);
    const note = (text: string) => h('p', { className: 'mesh-note', textContent: text });
    const missing = note(`Faces sans UV : ${model.uvMissing()}`);
    missing.dataset.meshFact = 'uv-missing';
    uvBody.replaceChildren(...(ready ? [missing,
      group(act('Déplier', () => model.unwrap(), 'Mettre l’élément (ou les faces choisies) à plat : ouvert le long de ses arêtes vives, morceaux droits et rangés dans l’image', 'uv-unwrap')),
      note('Coutures (en rouge) : cliquez des arêtes (Maj : plusieurs, Alt : une boucle).'),
      group(act('Couper', () => model.cutSeams(true), 'Ouvrir les arêtes choisies (ou le tour des faces choisies) et remettre à plat', 'uv-cut'),
        act('Recoller', () => model.cutSeams(false), 'Refermer les arêtes choisies et remettre à plat', 'uv-join')),
      note('Projection, pour un motif qui se répète :'),
      group(uvDensity, project('Boîte', 'box', 'Projection boîte', 'uv-box'), project('Cylindre', 'cylinder', 'Projection cylindrique', 'uv-cylinder')),
      group(project('Plan X', 'planar-x', 'Projection plane X', 'uv-x'), project('Plan Y', 'planar-y', 'Projection plane Y', 'uv-y'), project('Plan Z', 'planar-z', 'Projection plane Z', 'uv-z')),
      group(act('Retirer', () => model.clearUv(), 'Retirer les UV', 'uv-clear'))] : [hint('Choisissez l’élément à déplier (clic dans la vue).')]));
    return uvBox;
  }

  /** Collisions: the boxes alone in the view; off again out of that mode. */
  let boxesOnly = false;
  const showBoxesOnly = (on: boolean) => {
    if (on === boxesOnly) return;
    boxesOnly = on;
    viewport.collidersOnly(on);
  };

  /** The start of the bar (greg, 2026-12-22): what the work of the mode asks for first, by icon. */
  function lead(): HTMLElement[] {
    const nodes = model.selection.nodes.length;
    const on = (control: HTMLButtonElement, enabled: boolean, pressed?: boolean) => {
      control.disabled = !enabled;
      if (pressed !== undefined) control.setAttribute('aria-pressed', String(pressed));
      return control;
    };
    const segment = (...children: HTMLElement[]) => h('span', { className: 'mesh-segment' }, ...children);
    switch (model.mode) {
      case 'assemble': return [segment(
        on(iconAct('copy', 'Dupliquer', () => model.duplicate(false), 'Dupliquer : copie indépendante (Ctrl+D)', 'duplicate'), nodes > 0),
        model.active?.kind === 'group' && nodes === 1
          ? iconAct('ungroup', 'Dégrouper', () => model.ungroup(), 'Dégrouper', 'ungroup')
          : on(iconAct('group', 'Grouper', () => model.group(), 'Grouper la sélection : deux éléments ou plus (Ctrl+G)', 'group'), nodes >= 2),
        on(iconAct('ground', 'Au sol', () => model.dropToGround(), 'Poser la sélection au sol', 'drop'), nodes > 0),
        on(iconAct('trash', 'Supprimer', () => model.remove(), 'Supprimer la sélection (Suppr)', 'remove'), nodes > 0))];
      case 'model': return [elements.element, viewport.tools.special];
      case 'paint': return model.uvOpen ? [elements.element] : [paintSwitch(), viewport.tools.special];
      case 'optimize': {
        const faces = model.selection.faces.length > 0;
        return [elements.element, segment(
          on(iconAct('lock', 'Protéger', () => model.protect(true), 'Protéger les faces choisies (indices : jamais retirées, fusionnées ni simplifiées)', 'protect'), faces),
          on(iconAct('unlock', 'Libérer', () => model.protect(false), 'Retirer la protection des faces choisies', 'unprotect'), faces)),
        segment(iconAct('clean', 'Nettoyer', () => model.clean(), 'Nettoyer : souder, retirer les faces dégénérées et sommets isolés, réorienter', 'clean'))];
      }
      case 'configure': {
        const node = nodes === 1 ? model.active : undefined;
        const part = node ? model.asset.config.parts.find(item => item.node === node.id) : undefined;
        const move = (kind: 'turn' | 'slide') => () => {
          if (part) { model.updatePart(part.id, { kind, ...(part.kind === kind ? {} : { travel: kind === 'turn' ? 90 : 0.5, min: undefined }) }); return; }
          if (!node || !model.addPart(node.id)) return;
          const made = model.asset.config.parts.find(item => item.node === node.id);
          if (made && kind === 'slide') model.updatePart(made.id, { kind, travel: 0.5 });
        };
        const stage = part ? 'kind' : 'make';
        return [segment(
          on(iconAct('rotate', 'Tourne', move('turn'), 'La pièce choisie tourne autour de son pivot (une porte, un bras, un couvercle)', `part-${stage}-turn`), !!node, part?.kind === 'turn'),
          on(iconAct('slide', 'Glisse', move('slide'), 'La pièce choisie glisse le long d’un axe (un tiroir, une pince, un piston)', `part-${stage}-slide`), !!node, part?.kind === 'slide'),
          on(iconAct('pivot', 'Pivot d’un clic', () => viewport.tools.setTool(viewport.tools.tool === 'pivot' ? 'select' : 'pivot'),
            'Pivot d’un clic : cliquez sur l’asset, le pivot se pose au coin le plus proche (Alt : au point exact) ; les flèches l’ajustent. Recliquez pour revenir à la sélection.', 'pivot-click'), !!node, viewport.tools.tool === 'pivot'),
          on(iconAct('reset', 'Tout au repos', () => model.restAll(), 'Tout au repos : chaque pièce revient à sa pose modelée (la vue seulement)', 'parts-rest'), model.asset.config.parts.length > 0))];
      }
      case 'game': {
        const boxes = model.asset.nodes.filter(node => node.collider).length;
        const chosen = nodes > 0 && model.selection.nodes.every(id => model.node(id)?.collider);
        return [segment(
          on(iconAct('hitbox', 'Boîte autour', () => model.addCollider(), 'Boîte de collision autour de ce qui est choisi (de l’asset entier si rien ne l’est)', 'collider-add'), model.asset.nodes.length > 0 && boxes < MODEL_LIMITS.colliders),
          on(iconAct('hitboxOnly', 'Boîtes seules', () => { showBoxesOnly(!boxesOnly); draw(true); }, 'Ne montrer que les boîtes de collision', 'collider-only'), boxes > 0 || boxesOnly, boxesOnly),
          on(iconAct('trash', 'Supprimer la boîte', () => model.removeColliders(), 'Supprimer les boîtes choisies (Suppr)', 'collider-remove'), chosen))];
      }
    }
  }

  /** The tools that fit the mode and the selection, in reading order, with their priority. */
  function entries(): Entry[] {
    const { selection } = model;
    const nodes = selection.nodes.length;
    const mesh = model.activeMesh;
    const faces = selection.faces.length;
    const vertices = selection.vertices.length;
    const edges = model.edges.length;
    const elements = model.element === 'face' ? faces : model.element === 'edge' ? edges : vertices;
    const list: Entry[] = [];
    const add = (priority: Priority, element: HTMLElement) => list.push({ element, priority });
    switch (model.mode) {
      case 'assemble': {
        if (!nodes) {
          add(3, hint(model.asset.nodes.length ? 'Choisissez un élément (clic, ou Maj + glisser) pour le déplacer, le dupliquer, le grouper…' : 'Ajoutez une primitive ou un élément du kit (bibliothèque à gauche).'));
          if (model.asset.nodes.length) add(2, group(act('Tout', () => model.selectAll(), 'Tout choisir (A)', 'select-all'), act('Origine', () => model.originToBase(), 'Origine de l’asset au centre de sa base', 'origin')));
          break;
        }
        // Dupliquer, Supprimer, Au sol, Grouper and Dégrouper open the bar over the view (`lead`).
        add(1, group(act('Copie liée', () => model.duplicate(true), 'Copie qui partage la géométrie (Alt+D)', 'duplicate-linked'),
          ...(nodes >= 2 ? [act('Fusionner', () => model.merge(), 'Fusion géométrique en un mesh', 'merge')] : [])));
        if (nodes === 2) {
          keepTool.setAttribute('aria-pressed', String(model.keepBooleanTool));
          add(2, group(act('Union', () => model.boolean('union'), 'Union : l’élément actif prend aussi le volume de l’autre (une seule surface)', 'boolean-union'),
            act('Différence', () => model.boolean('difference'), 'Différence : l’élément actif est creusé par l’autre (l’outil)', 'boolean-difference'),
            act('Intersection', () => model.boolean('intersection'), 'Intersection : il ne reste de l’élément actif que ce qui est dans l’autre', 'boolean-intersection'), keepTool));
        }
        if (nodes >= 2) {
          add(2, group(act('Aligner X', () => model.align(0, 'center'), 'Centrer sur l’élément actif en X', 'align-x'), act('Aligner Y', () => model.align(1, 'min'), 'Même base que l’élément actif', 'align-y'),
            act('Aligner Z', () => model.align(2, 'center'), 'Centrer sur l’élément actif en Z', 'align-z')));
        }
        add(2, group(act('Miroir X', () => model.mirrorCopy(0), 'Copie miroir liée en X', 'mirror-copy')));
        if (nodes === 1) {
          // The element's reference point (origin), where a moving part turns: on a side of its box.
          const where = h('select', { title: 'Où placer le point de référence' });
          where.setAttribute('aria-label', 'Point de référence');
          where.dataset.meshTool = 'pivot-preset';
          for (const item of pivotPresets) where.append(h('option', { value: item.id, textContent: item.label }));
          add(2, group(h('span', { className: 'mesh-note', textContent: 'Pivot' }), where,
            act('Placer', () => model.placePivot(model.selection.active, where.value as PivotPreset), 'Le point de référence de l’élément sur ce côté de sa boîte, sans le déplacer (outil « Pivot » de la vue, Maj + G : à la main)', 'pivot-place')));
        }
        add(3, group(arrayCount, arrayStep, act('Répéter', () => model.array('linear', value(arrayCount, 3), [value(arrayStep, 0.5), 0, 0]), 'Copies liées en ligne (X)', 'array-linear'),
          act('Cercle', () => model.array('circular', value(arrayCount, 3) + 1), 'Copies liées en cercle autour de Y', 'array-circular')));
        add(3, group(act('Appliquer', () => model.applyTransform(), 'Écrire la transformation dans les sommets', 'apply-transform'), act('Origine', () => model.originToBase(), 'Origine de l’asset au centre de sa base', 'origin')));
        break;
      }
      case 'model': {
        if (!mesh) {
          add(3, hint('Choisissez l’élément à modeler (clic dans la vue ou dans « Éléments »).'));
          break;
        }
        modelMirror.setAttribute('aria-pressed', String(model.modelMirror));
        nameMirrors();
        add(2, group(modelMirror, mirrorAxis));
        add(2, group(act('Tout', () => model.selectAll(), 'Tout choisir (A)', 'select-all'), act('Lié', () => model.selectLinked(), 'Partie connectée (L)', 'select-linked'),
          act('Inverser', () => model.invertSelection(), 'Inverser la sélection : choisir ce qui ne l’est pas (Ctrl + I)', 'select-invert')));
        if (elements) add(2, growGroup());
        { const hiding = hideGroup(elements); if (hiding) add(2, hiding); }
        if (elements) add(3, group(act('Image', () => model.selectMirror(), `Image : ajouter au choix l’image de ce qui est choisi, de l’autre côté du plan ${model.mirrorName} = 0 de l’élément`, 'select-mirror')));
        if (model.element === 'face' && faces) {
          add(1, group(extrudeDistance, act('Extruder', () => model.extrude(value(extrudeDistance, 0.05)), 'Extruder les faces (E)', 'extrude'),
            insetAmount, act('Inset', () => model.inset(value(insetAmount, 0.02)), 'Inset des faces (I)', 'inset')));
          add(1, group(act('Supprimer', () => model.deleteElements(), 'Supprimer les faces (Suppr)', 'delete-elements'), act('Retourner', () => model.flip(), 'Retourner les faces (inverser leurs normales)', 'flip')));
          add(2, group(act('Aplatir Y', () => model.flatten(1), 'Aligner les sommets choisis en Y', 'flatten-y')));
        } else if (model.element === 'edge' && edges) {
          add(1, group(act('Boucle', () => model.selectLoop('loop'), 'La boucle d’arêtes passant par la dernière choisie (Alt + clic)', 'select-loop'),
            act('Anneau', () => model.selectLoop('ring'), 'L’anneau d’arêtes en face de la dernière choisie (Ctrl + Alt + clic)', 'select-ring')));
          add(1, group(act('Coupe en boucle', () => model.loopCut(), 'Une nouvelle boucle d’arêtes à travers l’anneau de la dernière arête choisie (Ctrl + R)', 'loop-cut'), loopCutAt, loopCutCount, loopCutSpread,
            subdivideCuts, act('Subdiviser', () => model.subdivideEdges(value(subdivideCuts, 1)), 'Couper les arêtes choisies en parts égales', 'subdivide')));
          add(2, group(h('span', { className: 'mesh-slide-label' }, 'Glisser'), slide));
          add(1, group(bevelWidth, bevelSegments, act('Biseau', () => model.bevel(value(bevelWidth, 0.02), segmentsOf()), 'Chanfreiner les arêtes choisies : une bande de cette largeur, les coins refermés ; arrondie avec plusieurs segments (Ctrl + B)', 'bevel')));
          add(1, group(act('Dissoudre', () => model.dissolveEdges(), 'Retirer les arêtes en réunissant les faces de part et d’autre (même matériau)', 'dissolve'),
            act('Supprimer', () => model.deleteElements(), 'Supprimer les arêtes et leurs faces (Suppr)', 'delete-elements')));
        } else if (model.element === 'vertex' && vertices) {
          add(1, group(act('Supprimer', () => model.deleteElements(), 'Supprimer les sommets (Suppr)', 'delete-elements'), act('Aplatir Y', () => model.flatten(1), 'Aligner les sommets choisis en Y', 'flatten-y')));
          if (vertices === 2) add(1, group(act('Relier', () => model.connectVertices(), 'Couper la face entre les deux sommets choisis (J)', 'connect')));
          add(1, group(bevelWidth, act('Biseau', () => model.bevel(value(bevelWidth, 0.02)), 'Couper les coins choisis : une face à cette distance sur chaque arête (Ctrl + B)', 'bevel')));
          add(1, group(weldDistance, act('Souder', () => model.weld(value(weldDistance, 0.001)), 'Souder les sommets proches', 'weld')));
        } else {
          add(3, hint({
            face: 'Clic sur une face (Maj : ajouter) pour extruder, inset, supprimer…',
            edge: 'Clic près d’une arête (Maj : ajouter ; Alt : sa boucle) pour couper, biseauter, subdiviser, dissoudre…',
            vertex: 'Clic sur un point (Maj : ajouter) pour le déplacer, le souder, relier deux points…',
          }[model.element]));
        }
        // Prepare an assembly that moves (docs/106): a piece cut off, its reference point placed.
        // Copier / coller (docs/106 § MESHS-5): the copy follows the pointer until a click.
        if (elements || model.canPaste) {
          add(1, group(...(elements ? [act('Dupliquer', () => hooks.duplicateHere?.(), 'Copier les faces choisies sur place ; la copie suit la souris, clic pour la poser (Maj + D)', 'duplicate-elements'),
            act('Copier', () => model.copy(), 'Garder les faces choisies pour les coller ici ou dans un autre onglet (Ctrl + C)', 'copy')] : []),
          ...(model.canPaste ? [act('Coller', () => hooks.paste?.(), 'Coller ce qui a été copié dans cet élément ; il suit la souris, clic pour le poser (Ctrl + V)', 'paste')] : [])));
        }
        if (elements) {
          add(1, group(act('Séparer', () => model.separate(), 'Les faces choisies (ou celles que ferment les points, les arêtes) deviennent un élément', 'separate'),
            act('Séparer › onglet', () => hooks.separateToTab(), 'Séparer (P), puis modifier la pièce seule dans un onglet (« Rendre à l’assemblage » la remet)', 'separate-tab')));
          add(2, group(act('Pivot ici', () => model.placePivot(model.selection.active, 'selection'), 'Le point de référence (origine) de l’élément au centre de ce qui est choisi, sans le déplacer', 'pivot-here')));
        }
        add(2, group(act('Boucher', () => model.fill(), 'Boucher les trous', 'fill'), act('Miroir X', () => model.mirrorGeometry(0), 'Symétrie de la géométrie en X (soudée)', 'mirror-x'),
          act('Symétriser', () => model.symmetrize(), `Symétriser : les points d’un côté du plan ${model.mirrorName} = 0 prennent la place miroir de ceux de l’autre (à 1 cm près ; le côté des points choisis mène, +${model.mirrorName} sans choix) ; ceux à 1 mm du plan y vont`, 'symmetrize')));
        if (!(model.element === 'vertex' && vertices)) add(3, group(weldDistance, act('Souder', () => model.weld(value(weldDistance, 0.001)), 'Souder les sommets proches', 'weld')));
        add(3, group(act('Lisse', () => model.smooth(true), 'Ombrage lisse', 'smooth'), act('Plat', () => model.smooth(false), 'Ombrage plat', 'flat')));
        break;
      }
      case 'paint': {
        // Unfolding is a work of its own: the colours come back when the option is folded.
        if (model.uvOpen) {
          add(1, uvOption(mesh !== undefined));
          if (mesh) add(3, group(act('Tout', () => model.selectAll(), 'Tout choisir (A)', 'select-all'), act('Lié', () => model.selectLinked(), 'Choisir ce qui est relié à la sélection (L)', 'select-linked')));
          break;
        }
        paintColor.value = `#${model.color.toString(16).padStart(6, '0')}`;
        add(1, paintSwitch());
        paintMirror.setAttribute('aria-pressed', String(model.paintMirror));
        nameMirrors();
        add(2, group(paintMirror, mirrorAxis));
        const { level, signals, industrial, fixed } = model.palette;
        add(1, level.length ? swatches(level, fixed ? 'Palette fixée du niveau' : 'Couleurs du niveau', 'level') : hint('Le niveau n’a pas encore de couleurs : palette industrielle.'));
        // The level's palette as its author wants it (v52): kept with the room, one step of its history.
        // Less used than the colour itself: folded into « ⋯ » first.
        add(3, fixed
          ? group(act('+ Couleur', () => model.editPalette('add'), 'Ajouter la couleur du pinceau à la palette fixée du niveau (16 au plus ; pas une couleur de signal ni une nuance déjà là)', 'palette-add'),
            act('− Couleur', () => model.editPalette('remove'), 'Retirer la couleur du pinceau de la palette fixée du niveau', 'palette-remove'),
            act('Libérer', () => model.editPalette('release'), 'Libérer la palette : elle suit de nouveau les couleurs que le niveau utilise', 'palette-release'))
          : group(act('Fixer la palette', () => model.editPalette('fix'), 'Fixer la palette du niveau : ces couleurs, gardées avec le niveau, deviennent la palette stricte du niveau (« Palette du niveau » n’accepte plus qu’elles)', 'palette-fix'),
            act('+ Couleur', () => model.editPalette('add'), 'Fixer la palette avec la couleur du pinceau en plus', 'palette-add')));
        add(2, swatches(signals, 'Couleurs de signal (réservées aux témoins)', 'signal'));
        // A fixed palette, strict, leaves the industrial base aside.
        if (!(fixed && model.paletteOnly && level.length)) add(3, swatches(industrial, 'Palette industrielle', 'industrial'));
        add(2, group(paletteOnly, ...(model.paletteOnly ? [] : [paintColor])));
        // The brush's radius: faces or points around the touch (not for « Élément », which paints all).
        if (!model.paintObject) add(2, group(h('span', { className: 'mesh-note', textContent: 'Rayon' }), brushRadius));
        add(3, uvOption(mesh !== undefined));
        if (!mesh) {
          add(3, hint('Pinceau : clic ou glisser sur un élément. Ou choisissez des faces, puis « Peindre ».'));
          break;
        }
        // « Peindre » (what is chosen) stays in the bar; choosing tools fold first.
        add(1, group(act('Peindre', () => model.paint(model.paintObject ? 'object' : 'selection'), elements ? 'Peindre la sélection (P)' : 'Peindre la sélection (P) : choisissez d’abord des faces ou des points', 'paint')));
        if (elements) add(2, group(act('Remplacer', () => model.replaceColor(), 'Remplacer partout dans l’asset la couleur de la face (ou du point) choisie par celle du pinceau : une étape', 'replace-color')));
        add(3, group(...(faces ? [act('Même couleur', () => model.selectSameColor(), 'Choisir les faces de même couleur', 'same-color')] : []),
          act('Tout', () => model.selectAll(), 'Tout choisir (A)', 'select-all'),
          act('Inverser', () => model.invertSelection(), 'Inverser la sélection : choisir ce qui ne l’est pas (Ctrl + I)', 'select-invert')));
        if (elements) add(3, growGroup());
        { const hiding = hideGroup(elements); if (hiding) add(2, hiding); }
        break;
      }
      case 'optimize': {
        const off = model.offPalette();
        if (off) {
          const note = hint(`${off} face(s) hors de la palette du niveau`);
          note.dataset.meshOffPalette = String(off);
          add(1, group(note, act('Ramener à la palette', () => model.snapToPalette(), 'Chaque couleur hors palette prend la plus proche de la palette du niveau (les couleurs de signal restent)', 'snap-palette')));
        }
        add(1, group(act('Partager les matériaux', () => model.shareMaterials(), 'Fusionner les matériaux identiques (moins d’appels de dessin)', 'share-materials')));
        add(2, group(weldDistance, act('Souder', () => model.weld(value(weldDistance, 0.001)), 'Souder les sommets proches', 'weld')));
        if (mesh) {
          simplifyRatio.value = String(model.simplifyRatio);
          simplifyTolerance.value = String(model.simplifyTolerance);
          add(1, group(simplifyRatio, simplifyTolerance, act('Simplifier', () => model.simplify(), 'Moins de triangles pour la même forme : faces protégées, bords et contours de couleur intacts ; une étape', 'simplify')));
          // Faces of clues: never removed by an optimisation (chosen here, where it matters).
          if (!faces) add(3, hint('Faces d’indice (symboles, codes) : choisissez-les pour les protéger de l’optimisation.'));
        }
        break;
      }
      case 'configure': {
        // Lot AR-6 (docs/105 § 9): the verbs of an articulated assembly, in the order of the work —
        // what moves and how, what it hangs on, where it turns.
        const node = nodes === 1 ? model.active : undefined;
        const parts = model.asset.config.parts;
        const part = node ? parts.find(item => item.node === node.id) : undefined;
        const title = (text: string) => h('span', { className: 'mesh-note mesh-tools-label', textContent: text });
        const pressed = (control: HTMLElement, on: boolean) => { control.setAttribute('aria-pressed', String(on)); return control; };
        if (!node) add(1, hint(nodes ? 'Un seul élément à la fois.' : 'Cliquez la pièce qui bouge dans la vue (Alt + clic : un élément qu’elle porte), ou choisissez-la dans « Éléments ».'));
        else {
          // 1. What moves, and how.
          if (!part) add(1, hint('Pièce fixe : « Tourne » ou « Glisse », dans la barre de la vue, la rend mobile.'));
          else {
            add(1, group(title(`Pièce « ${part.id} » : ${part.kind === 'turn' ? 'tourne' : 'glisse'}`)));
            add(1, group(title('Axe'), ...(['x', 'y', 'z'] as const).map(axis => pressed(act(axis.toUpperCase(), () => model.updatePart(part.id, { axis }),
              `${part.kind === 'turn' ? 'Tourne autour' : 'Glisse le long'} de son axe ${axis.toUpperCase()} (${axis === 'x' ? 'rouge' : axis === 'y' ? 'vert' : 'bleu'})`, `part-axis-${axis}`), part.axis === axis))));
          }
          // 2. What it hangs on: it follows every move of that element (a forearm on the arm).
          const inside = new Set(subtree(model.asset, node.id));
          const carrier = h('select', { title: 'Accrochée à : l’élément qui la porte ; elle suit tous ses mouvements' });
          carrier.setAttribute('aria-label', 'Accrochée à');
          carrier.dataset.meshTool = 'attach-to';
          carrier.append(h('option', { value: '', textContent: 'Le corps (fixe)' }));
          for (const other of model.asset.nodes) {
            if (inside.has(other.id) || other.collider) continue;
            const moving = parts.find(item => item.node === other.id);
            carrier.append(h('option', { value: other.id, textContent: moving ? `${other.label} (mobile)` : other.label }));
          }
          carrier.value = node.parent ?? '';
          carrier.onchange = () => { model.attach(node.id, carrier.value || undefined); viewport.focus(); };
          add(1, group(title('Accrochée à'), carrier));
          // 3. Where it turns: a side of its box, or a click on the asset (« Pivot » tool).
          const where = h('select', { title: 'Où placer le pivot' });
          where.setAttribute('aria-label', 'Pivot');
          where.dataset.meshTool = 'motion-pivot-preset';
          for (const item of pivotPresets) where.append(h('option', { value: item.id, textContent: item.label }));
          add(1, group(title('Pivot'), where, act('Placer', () => model.placePivot(node.id, where.value as PivotPreset), 'Le pivot sur ce côté de la boîte de l’élément, sans le déplacer', 'motion-pivot-place')));
        }
        add(3, group(act('Origine', () => model.originToBase(), 'Origine de l’asset au centre de sa base', 'origin')));
        break;
      }
      case 'game':
        add(3, hint(`${model.asset.nodes.filter(node => node.collider).length || 'Aucune'} boîte(s). « Boîte autour » (barre de la vue) en ajoute une à la taille de ce qui est choisi ; Déplacer et Échelle la règlent. Rôle, solidité et publication : dans l’inspecteur.`));
        if (model.asset.nodes.length) add(2, group(act('Tout', () => model.selectAll(), 'Tout choisir (A)', 'select-all')));
        break;
    }
    return list;
  }

  const elements = elementSwitch();
  const separator = () => h('span', { className: 'editor-topbar-sep' });
  /** The bar, in reading order; too narrow, « Isoler » folds first, then the rest from the right. */
  const leading = h('span', { className: 'mesh-segment', role: 'group', ariaLabel: 'Outils du mode' });
  leading.dataset.meshLead = '';
  const settings: Entry[] = [
    { element: leading, priority: 1 },
    { element: h('span', { className: 'mesh-segment' }, separator(), ortho, pivot, grid, frame, xray, separator()), priority: 1 },
    { element: display, priority: 1 },
    { element: h('span', { className: 'mesh-segment' }, separator(), isolate), priority: 3 },
    { element: viewport.tools.keeper, priority: 1 },
  ];
  showDisplay(shownDisplay);
  // The view keeps the keyboard after a tool chosen in the pane or the bar.
  for (const part of [viewport.tools.special, viewport.tools.pivot, viewport.tools.keeper]) part.addEventListener('click', () => viewport.focus());

  /**
   * Puts every tool in the bar, then moves the least used into « ⋯ » until the bar fits its width
   * (layout is read only here: on a change of mode, selection or size, never per frame).
   */
  let drawn = '';
  /** What the bar's content depends on: a drag that only moves geometry redraws nothing. */
  const context = () => {
    const { selection } = model;
    // Mouvement: the tools follow the chosen element, its part, what carries it and the tool.
    const motion = model.mode === 'configure' ? [model.selection.active ?? '', model.active?.parent ?? '', JSON.stringify(model.asset.config.parts.find(part => part.node === model.selection.active) ?? null), model.asset.config.parts.length, model.asset.nodes.length, viewport.tools.tool] : [];
    const paint = model.mode === 'paint' ? [model.color, model.paletteOnly, model.paintObject, model.paintMirror, model.mirrorAxis, model.palette.level.map(item => item.color).join(), model.palette.fixed, model.uvOpen, model.uvOpen ? model.uvMissing() : ''] : model.mode === 'model' ? [model.modelMirror, model.mirrorAxis] : model.mode === 'optimize' ? [model.offPalette()] : model.mode === 'game' ? [boxesOnly, model.asset.nodes.filter(node => node.collider).length, model.selection.nodes.every(id => model.node(id)?.collider)] : [];
    return [model.mode, model.element, ...paint, ...motion, selection.nodes.length, model.active?.kind ?? '', !!model.activeMesh, selection.faces.length > 0, Math.min(3, selection.vertices.length), model.edges.length > 0, model.asset.nodes.length > 0, model.hiddenCount(), model.canPaste, bar.clientWidth].join('|');
  };

  function draw(force = false) {
    elements.sync();
    if (model.mode !== 'game') showBoxesOnly(false);
    syncUv();
    // Settings the view may change (« Coupe en boucle » tool): shown as they are, unless being typed.
    for (const [field, shown] of [[loopCutAt, Math.round(model.loopCutAt * 100)], [loopCutCount, model.loopCutCount], [loopCutSpread, Math.round(model.loopCutSpread * 100)]] as const) {
      if (document.activeElement !== field) field.value = String(shown);
    }
    // The spread only matters to several loops.
    loopCutSpread.disabled = model.loopCutCount < 2;
    const key = context();
    if (!force && key === drawn) return;
    drawn = key;
    const tools = entries();
    leading.replaceChildren(...lead());
    const mode = meshModes.find(item => item.id === model.mode)!;
    panelTitle.textContent = mode.label;
    panelLead.textContent = mode.hint;
    panel.dataset.meshToolsMode = mode.id;
    panel.replaceChildren(panelTitle, panelLead, viewport.tools.pivot, ...tools.map(entry => entry.element));
    const all = [...settings];
    const folded = new Set<Entry>();
    const place = () => bar.replaceChildren(...settings.filter(entry => !folded.has(entry)).map(entry => entry.element), more);
    const fits = () => bar.scrollWidth <= bar.clientWidth + 1;
    moreBody.replaceChildren();
    more.hidden = true;
    place();
    bar.dataset.meshFolded = '0';
    // Hidden (atelier closed): nothing to measure.
    if (!bar.clientWidth || fits()) return;
    more.hidden = false;
    const order = all.sort((a, b) => b.priority - a.priority || all.indexOf(b) - all.indexOf(a));
    for (const entry of order) {
      if (fits()) break;
      folded.add(entry);
      entry.element.remove();
    }
    // Room left by a wide group: the most used of the folded tools come back if they fit.
    for (const entry of [...order].reverse()) {
      if (!folded.has(entry)) continue;
      folded.delete(entry);
      place();
      if (!fits()) folded.add(entry);
    }
    place();
    // In the menu, in reading order.
    moreBody.replaceChildren(...all.filter(entry => folded.has(entry)).map(entry => entry.element));
    bar.dataset.meshFolded = String(folded.size);
  }

  // A tool chosen in « ⋯ » closes it.
  moreBody.addEventListener('click', event => { if ((event.target as HTMLElement).closest('button')) more.open = false; });
  let width = 0;
  const resize = new ResizeObserver(() => {
    if (Math.abs(bar.clientWidth - width) < 1) return;
    width = bar.clientWidth;
    draw(true);
  });
  resize.observe(bar);
  // Mouvement shows whether « Pivot d’un clic » is on.
  viewport.tools.onTool(() => { if (model.mode === 'configure') draw(); });

  return {
    element: bar,
    /** The tools of the mode, for the « Outils » tab of the left column. */
    tools: panel,
    /** Redraws when the mode, the kind of selection or the width changed (`force`: always). */
    draw,
    /** The display shown changed elsewhere (UV mode shows the checker). */
    get display() { return shownDisplay; },
    setDisplay: showDisplay,
    /** Toggles a view setting as its button would (keyboard shortcuts). */
    press(setting: 'xray' | 'isolate') { (setting === 'xray' ? xray : isolate).click(); },
    extrudeDistance: () => value(extrudeDistance, 0.05),
    insetAmount: () => value(insetAmount, 0.02),
    bevelWidth: () => value(bevelWidth, 0.02),
    bevelSegments: segmentsOf,
    dispose() { resize.disconnect(); },
  };
}
