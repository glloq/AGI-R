import './view-aids.css';
import { roomAlone, roomOfPoint } from '../content/room-groups';
import type { EditLight } from '../rendering/view';
import { iconPaths, iconSvg } from './icons';
import type { mountSandboxEditor } from './sandbox-editor';
import type { startSession } from './session';
import { collisionBodies, routeBodies } from '../content/collision-bodies';
import { COLLISION_TIERS, collisionTiers, TIER_COLOURS, TIER_LABELS } from '../content/collision-tiers';
import { ceilingsOf, setViewAids, viewAids } from './view-aids-pref';
import { levelStoreys, otherStoreys } from '../content/storey-view';
import { mountBuildPlan } from './plan/build-plan';

/** View aids icons (lot C2), kept here: icons.ts is in the game's bundle. */
const AID_ICONS = {
  ceilings: '<path d="M3 6h18"/><path d="M5 6v13h14V6"/><path d="M9 10h6" stroke-dasharray="2 2"/>',
  nearWalls: '<path d="M4 20V6l8-3 8 3v14"/><path d="M4 6l8 3 8-3M12 9v11" opacity=".55"/>',
  oneRoom: '<rect x="3" y="4" width="8" height="8" rx="1"/><rect x="13" y="4" width="8" height="8" rx="1" stroke-dasharray="2 2"/><rect x="3" y="14" width="18" height="6" rx="1" stroke-dasharray="2 2"/>',
  collisions: '<rect x="4" y="9" width="9" height="9" rx="1"/><rect x="11" y="5" width="9" height="9" rx="1" stroke-dasharray="2 2"/><path d="M13 9h-2v4"/>',
  storey: '<path d="M4 20h16M4 14h16" stroke-dasharray="2 2"/><path d="M4 8h16"/><path d="M6 8v6M18 8v6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7.5v.5"/>',
  lines: '<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M6.5 16.5 10 13M12 11l2-2M15.5 7.5l2-.5" />',
  glows: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8" stroke-dasharray="2.5 2.5"/>',
  orbitFree: '<circle cx="12" cy="12" r="2"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="M9 4.5 12 3l3 1.5M9 19.5l3 1.5 3-1.5"/>',
} as const;

type Editor = ReturnType<typeof mountSandboxEditor>;
type Session = ReturnType<typeof startSession>;

export { ceilingsOf };

const LIGHTS: readonly { mode: EditLight; label: string }[] = [
  { mode: 'work', label: 'Lumière de travail : la salle est lisible, même une pièce sombre' },
  { mode: 'lit', label: 'Éclairage du jeu, toutes les lampes allumées' },
  { mode: 'start', label: 'Éclairage du jeu, comme au départ du niveau (une pièce sombre reste sombre)' },
];

/**
 * View aids of « Construire » (lot C2, docs/58): buttons at the right of the bar over the 3D view.
 * Ceilings hidden, near walls cut away or not, one room alone, the camera of Meshs, the light of
 * the view. Editor only: the game never sees any of it.
 */
export function mountViewAids(stage: HTMLElement, editor: Editor, session: () => Session, light: { get(): EditLight; set(mode: EditLight): void }, collisions: { shown(): boolean; set(on: boolean): void }) {
  // In the bar over the view (greg, 2026-12-09), from the left: the camera pivot (already there),
  // the camera | the work light | ceilings, near walls, one room | then grid, rotation and the rest.
  const pivot = stage.querySelector<HTMLElement>('[data-edit-pivot]')!;
  const group = document.createElement('div');
  group.className = 'editor-view-aids';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Aides de la vue');
  group.dataset.viewAids = '';
  const sep = '<span class="editor-topbar-sep" aria-hidden="true"></span>';
  group.innerHTML = `
    <button class="has-icon" type="button" data-aid="plan" aria-label="Plan 2D à la place de la vue 3D" aria-pressed="false">${iconSvg(iconPaths('plan'))}</button>${sep}
    <button class="has-icon" type="button" data-aid="camera" aria-label="Caméra libre" aria-pressed="false">${iconSvg(AID_ICONS.orbitFree)}</button>${sep}
    <button class="has-icon" type="button" data-aid="light" aria-label="Éclairage : travail ou jeu" aria-pressed="true">${iconSvg(iconPaths('bulb'))}</button>${sep}
    <button class="has-icon" type="button" data-aid="ceilings" aria-label="Masquer les plafonds" aria-pressed="false">${iconSvg(AID_ICONS.ceilings)}</button>
    <button class="has-icon" type="button" data-aid="cutaway" aria-label="Couper les murs devant la caméra" aria-pressed="true">${iconSvg(AID_ICONS.nearWalls)}</button>
    <button class="has-icon" type="button" data-aid="room" aria-label="Pièce seule" aria-pressed="false">${iconSvg(AID_ICONS.oneRoom)}</button>
    <button class="has-icon" type="button" data-aid="storey" aria-label="Étage seul" aria-pressed="false">${iconSvg(AID_ICONS.storey)}</button>${sep}
    <button class="has-icon" type="button" data-aid="collisions" aria-label="Collisions" aria-pressed="false">${iconSvg(AID_ICONS.collisions)}</button>
    <button class="has-icon" type="button" data-aid="info" aria-label="Infos de l’objet dans la vue" aria-pressed="true">${iconSvg(AID_ICONS.info)}</button>
    <button class="has-icon" type="button" data-aid="lines" aria-label="Traits des liens, de la logique et des animations" aria-pressed="true">${iconSvg(AID_ICONS.lines)}</button>
    <button class="has-icon" type="button" data-aid="glows" aria-label="Halos des lampes et des voyants" aria-pressed="false">${iconSvg(AID_ICONS.glows)}</button>`;
  pivot.after(group);
  const button = (name: string) => group.querySelector<HTMLButtonElement>(`[data-aid="${name}"]`)!;
  const ceilings = button('ceilings');
  const cutaway = button('cutaway');
  const roomButton = button('room');
  const storeyButton = button('storey');
  const camera = button('camera');
  const lightButton = button('light');
  const collisionButton = button('collisions');
  const infoButton = button('info');
  const linesButton = button('lines');
  const glowsButton = button('glows');
  // Lot PV-3 (docs/91): the plan in place of the 3D view, to lay out the objects on the ground.
  const planButton = button('plan');
  const buildPlan = mountBuildPlan(stage, editor, session, () => draw());
  planButton.onclick = () => buildPlan.toggle();
  // Legend of the collision view, over the view's bottom left corner; built only when shown.
  const legend = document.createElement('div');
  legend.className = 'collision-legend';
  legend.dataset.collisionLegend = '';
  legend.hidden = true;
  stage.append(legend);

  /** The room shown alone, and what was hidden for it (shown again when it ends). */
  let alone: { id: string; hidden: string[] } | undefined;
  /** The storey shown alone (« Étage seul »), and what was hidden for it. */
  let floor: { storey: number; hidden: string[] } | undefined;

  /**
   * Maj held over the Lab, or a right drag begun with it (its mode stays until the release): the
   * « Caméra libre » button shows the other mode while it lasts (greg, 2026-12-13).
   */
  const shift = { key: false, drag: false, get on() { return this.key || this.drag; } };
  const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  const setShift = (key: boolean, drag = shift.drag) => {
    if (key === shift.key && drag === shift.drag) return;
    const was = shift.on;
    shift.key = key;
    shift.drag = drag;
    if (shift.on !== was) drawCamera();
  };
  // Ctrl alone does the same (q. 760, Firefox); a shortcut (Ctrl+Z…) puts the button back at once.
  const swapKey = (event: KeyboardEvent) => event.key === 'Shift' || event.key === 'Control';
  window.addEventListener('keydown', event => {
    if (swapKey(event) && !typing(event.target)) setShift(true);
    else if (!swapKey(event)) setShift(false);
  });
  window.addEventListener('keyup', event => { if (swapKey(event)) setShift(false); });
  window.addEventListener('blur', () => setShift(false, false));
  stage.addEventListener('pointerdown', event => {
    if (event.button === 2 && (event.shiftKey || event.ctrlKey) && event.target instanceof HTMLCanvasElement) setShift(shift.key, true);
  }, { capture: true });
  window.addEventListener('pointerup', event => { if (event.button === 2) setShift((event.shiftKey || event.ctrlKey) && shift.key, false); }, { capture: true });

  /** Only the camera button: Maj and Ctrl redraw it alone, nothing else of the bar. */
  function drawCamera() {
    camera.setAttribute('aria-pressed', String((viewAids().camera === 'free') !== shift.on));
    camera.toggleAttribute('data-shift', shift.on);
  }

  function draw() {
    const room = editor.document;
    planButton.setAttribute('aria-pressed', String(buildPlan.on));
    planButton.title = buildPlan.on
      ? 'Plan 2D montré à la place de la vue 3D (en pause) : glisser un objet le déplace au sol, R le tourne. Cliquer pour revenir à la vue 3D'
      : 'Plan 2D à la place de la vue 3D : poser et déplacer les objets au sol sans la 3D (la vue 3D se met en pause)';
    const ceilingIds = room ? ceilingsOf(room.entities) : [];
    const hidden = ceilingIds.length > 0 && ceilingIds.every(id => editor.isHidden(id));
    ceilings.setAttribute('aria-pressed', String(hidden));
    ceilings.disabled = !ceilingIds.length;
    ceilings.title = hidden ? 'Plafonds masqués dans l’éditeur (le jeu les garde) : cliquer pour les réafficher' : 'Masquer tous les plafonds dans l’éditeur (le jeu les garde)';
    const aids = viewAids();
    cutaway.setAttribute('aria-pressed', String(aids.cutaway));
    cutaway.title = aids.cutaway
      ? 'Murs devant la caméra coupés : on voit l’intérieur depuis n’importe où (cliquer pour tout montrer)'
      : 'Tous les murs sont montrés, même ceux devant la caméra (cliquer pour couper ceux qui gênent)';
    roomButton.setAttribute('aria-pressed', String(Boolean(alone)));
    roomButton.disabled = !room?.floorPlan;
    roomButton.title = !room?.floorPlan ? 'Pièce seule : le niveau n’a pas de plan d’étage'
      : alone ? 'Seule une pièce est montrée ; choisir un objet d’une autre pièce la montre à son tour. Cliquer pour tout montrer'
        : 'Montrer seulement la pièce de la sélection (ou celle au centre de la vue), cacher les autres';
    const storeys = room ? levelStoreys(room) : [];
    if (floor && floor.storey >= storeys.length) showStorey(undefined);
    storeyButton.disabled = storeys.length < 2;
    storeyButton.setAttribute('aria-pressed', String(Boolean(floor)));
    storeyButton.dataset.storey = floor ? String(floor.storey) : '';
    storeyButton.title = storeys.length < 2 ? 'Étage seul : le niveau n’a qu’un étage'
      : floor ? `Seul « ${storeys[floor.storey]!.label} » est montré. Cliquer pour ${floor.storey + 1 < storeys.length ? `« ${storeys[floor.storey + 1]!.label} »` : 'tout montrer'}`
        : `Montrer un seul étage pour y travailler (les autres sont cachés dans l’éditeur) : cliquer pour « ${storeys[0]!.label} », encore pour le suivant`;
    // Maj held (or a right drag begun with it): the button shows the mode the drag takes.
    drawCamera();
    camera.title = aids.camera === 'free'
      ? 'Caméra libre, comme dans Meshs : clic molette tourne autour du pivot, clic droit (ou Maj) glisse la vue dans le plan de l’écran, en hauteur aussi ; Maj ou Ctrl + clic droit : hauteur bloquée. Cliquer pour revenir à la caméra au sol'
      : 'Caméra au sol : clic molette tourne autour du pivot, clic droit (ou Maj) glisse la vue sur le sol ; Maj ou Ctrl + clic droit : en hauteur aussi. Cliquer pour la caméra libre de Meshs (glisser aussi en hauteur)';
    infoButton.setAttribute('aria-pressed', String(aids.info));
    infoButton.title = aids.info
      ? 'Infos de la sélection montrées dans la vue (cotes de saut…). Cliquer pour les cacher'
      : 'Infos de la sélection cachées dans la vue (l’inspecteur les garde). Cliquer pour les montrer';
    linesButton.setAttribute('aria-pressed', String(aids.lines));
    linesButton.title = aids.lines
      ? 'Traits montrés : liens et logique entre objets, aide au saut, trajets des animations. Cliquer pour les cacher'
      : 'Traits cachés (liens, logique, saut, animations). Cliquer pour les montrer';
    glowsButton.setAttribute('aria-pressed', String(aids.glows));
    glowsButton.title = aids.glows
      ? 'Halos des lampes et des voyants allumés montrés dans l’éditeur (jamais dans le jeu) ; un clic sur un halo choisit sa lampe. Cliquer pour les cacher'
      : 'Halos des lampes et des voyants cachés (le jeu n’en montre pas). Cliquer pour les montrer dans l’éditeur et choisir une lampe par son halo';
    const mode = LIGHTS.find(item => item.mode === light.get()) ?? LIGHTS[0]!;
    lightButton.dataset.mode = mode.mode;
    lightButton.setAttribute('aria-pressed', String(mode.mode === 'work'));
    lightButton.title = `${mode.label}. Cliquer pour passer à l’éclairage suivant`;
    const shown = collisions.shown();
    collisionButton.setAttribute('aria-pressed', String(shown));
    collisionButton.title = shown
      ? 'Collisions montrées : couleur selon le nombre de boîtes que le moteur teste, gris sans collision. Cliquer pour les cacher'
      : 'Montrer les collisions : ce qui arrête le robot, coloré selon sa complexité, et ce qui n’a pas de collision';
    legend.hidden = !shown || !room;
    if (shown && room) {
      // What the engine tests: the boxes of each object (props split into their colliders, routes).
      const { counts } = collisionTiers([...collisionBodies(room.entities), ...routeBodies(room)], room.entities);
      const zones = room.entities.filter(entity => entity.mechanism?.type === 'zone').length;
      const rgb = (colour: readonly number[]) => `rgb(${colour.map(value => Math.round(value * 255)).join(' ')})`;
      legend.replaceChildren(...COLLISION_TIERS.filter(tier => counts[tier]).map(tier => {
        const row = document.createElement('span');
        row.dataset.collisionTier = tier;
        row.innerHTML = `<i style="background:${rgb(TIER_COLOURS[tier])}"></i>${TIER_LABELS[tier]} · ${counts[tier]}`;
        return row;
      }), ...(zones ? [Object.assign(document.createElement('span'), { innerHTML: `<i style="background:rgb(176 124 255)"></i>déclencheur · ${zones}` })] : []));
    }
  }

  ceilings.onclick = () => {
    const ids = ceilingsOf(editor.document?.entities ?? []);
    const hide = ids.some(id => !editor.isHidden(id));
    editor.setHidden(ids, hide);
    // Remembered: the next room opens the same way.
    setViewAids({ ceilings: hide });
    editor.report(hide ? 'Plafonds masqués dans l’éditeur ; le jeu les garde.' : 'Plafonds réaffichés.');
    draw();
  };
  cutaway.onclick = () => {
    const on = !viewAids().cutaway;
    setViewAids({ cutaway: on });
    session().edit.cutawayOn(on);
    draw();
  };
  camera.onclick = () => {
    const style = viewAids().camera === 'free' ? 'ground' : 'free';
    setViewAids({ camera: style });
    session().edit.cameraStyle = style;
    editor.report(style === 'free' ? 'Caméra libre (comme Meshs) : clic molette pour tourner, clic droit pour glisser la vue, en hauteur aussi ; Maj ou Ctrl + clic droit : hauteur bloquée.' : 'Caméra au sol : clic molette pour tourner, clic droit pour glisser la vue sur le sol ; Maj ou Ctrl + clic droit : en hauteur aussi.');
    draw();
  };
  collisionButton.onclick = () => {
    const on = !collisions.shown();
    collisions.set(on);
    editor.report(on ? 'Collisions montrées : vert 1 boîte, jaune 2 à 4, orange 5 à 12, rouge plus ; cyan le robot passe ; gris sans collision ; violet déclencheur.' : 'Collisions cachées.');
    draw();
  };
  infoButton.onclick = () => {
    const on = !viewAids().info;
    setViewAids({ info: on });
    session().edit.infoOn(on);
    editor.report(on ? 'Infos de la sélection montrées dans la vue.' : 'Infos de la sélection cachées dans la vue ; l’inspecteur les garde.');
    draw();
  };
  linesButton.onclick = () => {
    const on = !viewAids().lines;
    setViewAids({ lines: on });
    session().edit.linesOn(on);
    editor.report(on ? 'Traits des liens, de la logique et des animations montrés.' : 'Traits des liens, de la logique et des animations cachés.');
    draw();
  };
  glowsButton.onclick = () => {
    const on = !viewAids().glows;
    setViewAids({ glows: on });
    session().edit.glowsOn(on);
    editor.report(on ? 'Halos des lampes et des voyants montrés dans l’éditeur ; un clic sur un halo choisit sa lampe. Le jeu n’en montre pas.' : 'Halos des lampes et des voyants cachés.');
    draw();
  };
  lightButton.onclick = () => {
    const index = LIGHTS.findIndex(item => item.mode === light.get());
    const next = LIGHTS[(index + 1) % LIGHTS.length]!;
    light.set(next.mode);
    editor.report(`${next.label}.`);
    draw();
  };

  /** Shows the room of the selection (or of the view centre) alone; undefined room: ends it. */
  function showAlone(roomId: string | undefined) {
    if (alone) editor.setHidden(alone.hidden, false);
    alone = undefined;
    const room = editor.document;
    const found = room && roomId ? roomAlone(room, roomId) : undefined;
    if (found) {
      const hide = found.hide.filter(id => !editor.isHidden(id));
      alone = { id: roomId!, hidden: hide };
      editor.setHidden(hide, true);
      editor.report(`Pièce seule : « ${found.label} ». Les autres pièces sont cachées dans l’éditeur.`);
    }
    draw();
  }
  /** Shows one storey alone (the others hidden in the editor); undefined: every storey again. */
  function showStorey(storey: number | undefined) {
    if (floor) editor.setHidden(floor.hidden, false);
    floor = undefined;
    const room = editor.document;
    if (room && storey !== undefined) {
      const hide = otherStoreys(room, storey).filter(id => !editor.isHidden(id));
      floor = { storey, hidden: hide };
      editor.setHidden(hide, true);
    }
  }
  storeyButton.onclick = () => {
    const room = editor.document;
    const storeys = room ? levelStoreys(room) : [];
    const next = floor ? floor.storey + 1 : 0;
    showStorey(next < storeys.length ? next : undefined);
    editor.report(floor ? `Étage seul : « ${storeys[floor.storey]!.label} ». Les autres étages sont cachés dans l’éditeur ; le jeu les garde.` : 'Tous les étages sont montrés.');
    draw();
  };
  roomButton.onclick = () => {
    if (alone) {
      showAlone(undefined);
      editor.report('Toutes les pièces sont montrées.');
      return;
    }
    const room = editor.document;
    const id = room ? roomOfPoint(room, editor.selection?.id, session().edit.focusPoint) : undefined;
    if (!id) {
      editor.report('Pièce seule : choisissez un objet d’une pièce, ou centrez la vue sur une pièce.');
      return;
    }
    showAlone(id);
  };

  // The room alone follows the selection into another room (a choice in the scene tree).
  const stop = editor.onChange(() => {
    if (alone && editor.document) {
      const id = editor.selection ? roomOfPoint(editor.document, editor.selection.id, undefined) : undefined;
      if (id && id !== alone.id) showAlone(id);
    }
    draw();
  });
  draw();
  return {
    /** The light of the view changed elsewhere (level settings): the button follows. */
    sync: draw,
    /** Lot PV-3b: the ray of a page point while the plan covers the view (undefined: aim in 3D). */
    planRay: (x: number, y: number) => buildPlan.ray(x, y),
    /** Leaving the editor: everything shown again. */
    reset() {
      alone = undefined;
      floor = undefined;
      draw();
    },
    dispose() {
      stop();
      buildPlan.dispose();
      group.remove();
      legend.remove();
    },
  };
}
