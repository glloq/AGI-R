import { descendants } from '../content/hierarchy';
import { roomAlone, roomOfPoint } from '../content/room-groups';
import type { Entity } from '../content/room';
import type { EditLight } from '../rendering/view';
import { icon } from './icons';
import type { mountSandboxEditor } from './sandbox-editor';
import type { startSession } from './session';
import { setViewAids, viewAids } from './view-aids-pref';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Session = ReturnType<typeof startSession>;

/** The ceilings of a room (floor-plan ceilings, or large thin slabs up high). */
export function ceilingsOf(entities: readonly Entity[]): string[] {
  const ceilings = entities.filter(entity => entity.structure === 'ceiling' || entity.id === 'ceiling' ||
    (entity.solid && entity.size[1] <= 0.25 && Math.min(entity.size[0], entity.size[2]) >= 1.5 && entity.position[1] >= 1.8));
  // With what hangs from them (ceiling lights): the inside of the rooms is seen from above.
  return [...new Set([...ceilings.map(entity => entity.id), ...descendants(entities, ceilings.map(entity => entity.id))])];
}

const LIGHTS: readonly { mode: EditLight; label: string }[] = [
  { mode: 'work', label: 'Lumière de travail : la salle est lisible, même une pièce sombre' },
  { mode: 'lit', label: 'Éclairage du jeu, toutes les lampes allumées' },
  { mode: 'start', label: 'Éclairage du jeu, comme au départ du niveau (une pièce sombre reste sombre)' },
];

/**
 * View aids of « Construire » (lot C2, docs/57): buttons at the right of the bar over the 3D view.
 * Ceilings hidden, near walls cut away or not, one room alone, the camera of Meshs, the light of
 * the view. Editor only: the game never sees any of it.
 */
export function mountViewAids(stage: HTMLElement, editor: Editor, session: () => Session, light: { get(): EditLight; set(mode: EditLight): void }) {
  // Under the tools of the view (Vue, Sélection, Déplacer…), after a thin divider.
  const bar = stage.querySelector<HTMLElement>('.editor-tools')!;
  const group = document.createElement('div');
  group.className = 'editor-view-aids';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Aides de la vue');
  group.dataset.viewAids = '';
  group.innerHTML = `
    <button class="has-icon" type="button" data-aid="ceilings" aria-label="Masquer les plafonds" aria-pressed="false">${icon('ceilings')}</button>
    <button class="has-icon" type="button" data-aid="cutaway" aria-label="Couper les murs devant la caméra" aria-pressed="true">${icon('nearWalls')}</button>
    <button class="has-icon" type="button" data-aid="room" aria-label="Pièce seule" aria-pressed="false">${icon('oneRoom')}</button>
    <button class="has-icon" type="button" data-aid="camera" aria-label="Caméra libre" aria-pressed="false">${icon('orbitFree')}</button>
    <button class="has-icon" type="button" data-aid="light" aria-label="Éclairage : travail ou jeu">${icon('bulb')}</button>`;
  const spacer = document.createElement('span');
  spacer.className = 'editor-tools-divider';
  spacer.setAttribute('aria-hidden', 'true');
  bar.append(spacer, group);
  const button = (name: string) => group.querySelector<HTMLButtonElement>(`[data-aid="${name}"]`)!;
  const ceilings = button('ceilings');
  const cutaway = button('cutaway');
  const roomButton = button('room');
  const camera = button('camera');
  const lightButton = button('light');

  /** The room shown alone, and what was hidden for it (shown again when it ends). */
  let alone: { id: string; hidden: string[] } | undefined;

  function draw() {
    const room = editor.document;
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
    camera.setAttribute('aria-pressed', String(aids.camera === 'free'));
    camera.title = aids.camera === 'free'
      ? 'Caméra libre, comme dans Meshs : clic droit (ou Maj) glisse la vue dans le plan de l’écran, en hauteur aussi. Cliquer pour revenir à la caméra au sol'
      : 'Caméra au sol : clic droit (ou Maj) glisse la vue sur le sol. Cliquer pour la caméra libre de Meshs (glisser aussi en hauteur)';
    const mode = LIGHTS.find(item => item.mode === light.get()) ?? LIGHTS[0]!;
    lightButton.dataset.mode = mode.mode;
    lightButton.title = `${mode.label}. Cliquer pour passer à l’éclairage suivant`;
  }

  ceilings.onclick = () => {
    const ids = ceilingsOf(editor.document?.entities ?? []);
    const hide = ids.some(id => !editor.isHidden(id));
    editor.setHidden(ids, hide);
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
    editor.report(style === 'free' ? 'Caméra libre (comme Meshs) : clic droit pour glisser la vue, en hauteur aussi.' : 'Caméra au sol : clic droit pour glisser la vue sur le sol.');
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
    /** Leaving the editor: everything shown again. */
    reset() {
      alone = undefined;
      draw();
    },
    dispose() {
      stop();
      spacer.remove();
      group.remove();
    },
  };
}
