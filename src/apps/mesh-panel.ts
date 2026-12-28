import { isAmbiencePoint } from '../content/pieces';
import type { Entity } from '../content/room';
import {
  allowedKinds, allowedLods, chosenLod, effectiveLod, lodLabels, meshKind, meshKindLabels, meshSettings, physicsLabels, physicsMode,
  outlinable, toKind, toLod, withMesh, type CollisionLod, type MeshKind,
} from '../content/mesh-config';
import { compoundBoxes, hasBakeGeometry, lodBoxes } from './collision-geometry';
import { el, hint } from './dom';
import { physicsSection } from './physics-panel';
import { handGesture } from '../content/hand-traits';
import { selectionFields } from './selection-fields';
import { icon } from './icons';
import type { mountSandboxEditor } from './sandbox-editor';
import { boxDrawing } from './box-tool';
import { drawRefusal } from '../content/drawn-boxes';

type Editor = ReturnType<typeof mountSandboxEditor>;

/**
 * The faces of a small isometric cube (viewBox 16 × 16): top, left, right. Filled with the colour
 * of the kind (`currentColor`, set by CSS), shaded per face; a trigger is a dashed outline only.
 */
const CUBE = { top: 'M8 1.5 14.5 5 8 8.5 1.5 5z', left: 'M1.5 5 8 8.5V15L1.5 11.5z', right: 'M14.5 5 8 8.5V15l6.5-3.5z' };

function cubeSvg(kind: MeshKind) {
  if (kind === 'trigger') {
    return `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="2 1.5" stroke-linejoin="round" aria-hidden="true"><path d="${CUBE.top}"/><path d="${CUBE.left}"/><path d="${CUBE.right}"/></svg>`;
  }
  return `<svg viewBox="0 0 16 16" width="14" height="14" stroke="rgb(0 0 0 / .45)" stroke-width=".7" stroke-linejoin="round" aria-hidden="true">`
    + `<path d="${CUBE.top}" fill="currentColor"/><path d="${CUBE.left}" fill="currentColor" fill-opacity=".72"/><path d="${CUBE.right}" fill="currentColor" fill-opacity=".48"/></svg>`;
}

/** The mark of a mesh kind (scene tree and « Config Mesh »): a cube, grey, green, blue, or dashed yellow. */
export function meshKindMark(kind: MeshKind) {
  const mark = el('span', { className: `mesh-kind mesh-kind-${kind}`, title: meshKindLabels[kind] });
  mark.innerHTML = cubeSvg(kind);
  mark.dataset.meshKind = kind;
  mark.setAttribute('aria-label', meshKindLabels[kind]);
  mark.setAttribute('role', 'img');
  return mark;
}

const MECHANISM_USE: Partial<Record<string, string>> = {
  item: 'Le robot le ramasse (G) et l’emporte.',
};

/**
 * « Config Mesh » (ADR 0079): what the selected meshes are to each subsystem — the robot, the
 * camera, light, shadows, the picture — with only the settings their kind uses. Every change is one
 * validated document change (one undo step); a multiple selection changes all the objects that
 * accept it, never a locked LOD. `collisionView` is the collision view, shared with the button of the
 * view aids: `set` turns it on or off, `apply` draws it again in a rebuilt view.
 */
export function mountMeshPanel(section: HTMLDetailsElement, editor: Editor, collisionView: { shown(): boolean; set(on: boolean): void; apply(on: boolean): void }) {
  const body = section.querySelector<HTMLElement>('[data-mesh-body]')!;
  const summary = section.querySelector<HTMLElement>('[data-mesh-summary]')!;
  let shown = '';

  const { selection, apply, select, check } = selectionFields(editor, () => render(true));

  function render(force = false) {
    const room = editor.editing ? editor.document : undefined;
    // The view is rebuilt after each change: the collision boxes stay shown in the new one.
    if (collisionView.shown()) collisionView.apply(Boolean(room));
    const entities = room ? selection() : [];
    const active = entities[0];
    // An ambience point (AMBIANCES-1) is drawn nowhere: no mesh to set.
    section.hidden = !active || isAmbiencePoint(active);
    if (!room || !active) {
      if (shown) body.replaceChildren();
      shown = '';
      summary.textContent = '';
      return;
    }
    const key = JSON.stringify(entities.map(entity => [entity.id, entity.solid, entity.mesh, entity.physics, entity.shape, entity.colliders?.length, entity.mechanism?.type, entity.castShadow, entity.grippable, entity.hold, entity.model, boxDrawing.active === entity.id]));
    if (!force && key === shown) return;
    // A control being used keeps its panel until the change is recorded.
    if (!force && body.contains(document.activeElement) && shown.split('"')[1] === key.split('"')[1]) return;
    shown = key;
    const kind = meshKind(active);
    const settings = meshSettings(active, room);
    const many = entities.length > 1;
    const kinds = new Set(entities.map(meshKind));
    const nodes: HTMLElement[] = [];

    // Type: the kinds every selected object accepts (a lens is never solid, a lift always is).
    const common = (['visual', 'simple', 'geometric', 'trigger'] as const).filter(candidate => entities.some(entity => allowedKinds(entity, room).includes(candidate)));
    const typeRow = el('div', { className: 'mesh-type-row' }, meshKindMark(kinds.size === 1 ? kind : 'visual'),
      select('Type de mesh', common.map(id => [id, meshKindLabels[id]]), kind, value => apply((entity, current) => {
        const target = value as MeshKind;
        if (!allowedKinds(entity, current).includes(target) || meshKind(entity) === target) return undefined;
        if (entity.mesh?.lock) throw new Error(`« ${entity.label} » a un LOD verrouillé.`);
        const boxes = target === 'geometric' ? lodBoxes({ ...entity, solid: true, mesh: { ...entity.mesh, geometric: true } }, 'simplified') : target === 'simple' ? compoundBoxes({ ...entity, solid: true }) : undefined;
        if (target === 'geometric' && !boxes) throw new Error(`« ${entity.label} » n’a pas de maillage du kit à suivre.`);
        return toKind(entity, target, boxes);
      }, 'Type de mesh'), kinds.size > 1));
    nodes.push(typeRow);

    if (settings.lod) {
      // LOD: the options this kind offers; « Automatique » names what it resolved to.
      const geometry = hasBakeGeometry(active);
      const lods = allowedLods(active, kind, { compound: Boolean(compoundBoxes({ ...active, solid: true })), geometry });
      const chosen = chosenLod(active);
      const resolved = effectiveLod(active);
      const options = lods.map(id => [id, id === 'auto' ? `${lodLabels.auto} (${lodLabels[resolved]})` : lodLabels[id]] as [string, string]);
      const locked = entities.some(entity => entity.mesh?.lock);
      const lodField = select('Précision des collisions', options, chosen, value => apply(entity => {
        if (entity.mesh?.lock || meshKind(entity) !== kind) return undefined;
        const lod = value as Exclude<CollisionLod, 'none'>;
        const boxes = lodBoxes(entity, lod);
        if (lod !== 'primitive' && lod !== 'auto' && !boxes) throw new Error(`« ${entity.label} » : pas de boîtes pour cette précision.`);
        return toLod(entity, lod, boxes);
      }, 'Précision des collisions'), many && new Set(entities.map(chosenLod)).size > 1);
      const lodSelect = lodField.querySelector('select')!;
      lodSelect.disabled = active.mesh?.lock === true;
      lodSelect.dataset.meshSetting = 'lod';
      const lock = el('button', { type: 'button', className: 'icon-button has-icon mesh-lock', title: 'Verrouiller cette précision : objet critique pour une énigme. Ni un groupe, ni une sélection multiple, ni un changement de modèle ne le change.' });
      lock.innerHTML = icon('lock');
      lock.setAttribute('aria-label', 'Verrouiller la précision des collisions');
      lock.setAttribute('aria-pressed', String(locked));
      lock.dataset.meshSetting = 'lock';
      lock.onclick = () => apply(entity => (meshSettings(entity, room).lock ? withMesh(entity, { lock: locked ? undefined : true }) : undefined), 'Verrouillage de la précision');
      const boxes = active.colliders?.length ?? 1;
      nodes.push(el('div', { className: 'mesh-lod-row' }, lodField, lock));
      nodes.push(hint(resolved === 'primitive' ? 'Collision : la boîte de l’objet.' : `Collision : ${boxes} boîte(s)${kind === 'geometric' ? ' calculée(s) depuis le maillage' : resolved === 'drawn' ? ' dessinée(s) à la main' : ' du modèle'}.${kind === 'geometric' && !geometry ? ' Pas de maillage du kit : recalcul impossible.' : ''}`));
    }

    // Boxes drawn on the object, in the view (docs/208).
    if (!many) {
      const refusal = drawRefusal(active);
      const on = boxDrawing.active === active.id;
      const draw = el('button', { type: 'button', className: 'mesh-draw-boxes', title: 'Choisir dans la vue ce qui arrête R-01 : glisser un rectangle sur l’objet fait une boîte, ses boules blanches la règlent.' }, on ? 'Terminer le dessin des boîtes' : 'Dessiner les boîtes');
      draw.dataset.drawBoxes = '';
      draw.setAttribute('aria-pressed', String(on));
      draw.disabled = active.mesh?.lock === true;
      draw.onclick = () => { draw.blur(); if (on) boxDrawing.stop?.(); else boxDrawing.start?.(active.id); };
      if (!refusal) nodes.push(draw);
      else if (active.solid && !active.structure) nodes.push(hint(`Pas de boîtes à dessiner : ${refusal}.`));
    }

    // Whether R-01 moves it is chosen in « Porter, traîner, pousser » (handling-panel.ts); its mode is read here.
    if (settings.physics) {
      const mode = physicsMode(active, room);
      nodes.push(el('p', { className: 'mesh-readout' }, `Comportement physique : ${physicsLabels[mode]}${mode === 'kinematic' ? ' (déplacé par son mécanisme ou une animation)' : ''}`));
    }

    // Physical material and block dynamics (ADR 0132), folded: only for what has a surface.
    const physical = physicsSection(entities, apply);
    if (physical) nodes.push(physical);

    const collisions: HTMLElement[] = [];
    if (settings.robot) collisions.push(check('Collision avec le robot', 'Décoché : le robot le traverse et ne monte pas dessus.', entities, entity => entity.solid && entity.mesh?.robot !== false,
      on => apply(entity => (entity.solid ? withMesh(entity, { robot: on ? undefined : false }) : undefined), 'Collision avec le robot'), 'robot'));
    // A ramp or stairs keeps the camera out of the volume under it (greg 2026-12-11), solid or not.
    const blocks = (entity: Entity) => entity.solid || entity.shape === 'ramp' || entity.shape === 'stairs' || entity.shape === 'curve';
    if (settings.camera) collisions.push(check('Collision avec la caméra', 'Décoché : la caméra passe au travers au lieu de se rapprocher.', entities, entity => blocks(entity) && entity.mesh?.camera !== false,
      on => apply(entity => (blocks(entity) ? withMesh(entity, { camera: on ? undefined : false }) : undefined), 'Collision avec la caméra'), 'camera'));
    if (collisions.length) nodes.push(el('fieldset', { className: 'mesh-group' }, el('legend', {}, 'Collisions'), ...collisions));

    // Interaction and handling by the robot.
    const handling: HTMLElement[] = [];
    // MAINS-7: a control both hands work.
    if (handGesture(active) && active.mechanism?.type !== 'item') handling.push(check('Se fait à deux mains', 'R-01 y met ses deux mains. Quand « Les mains prises n’actionnent rien » est coché (inspecteur du robot R‑01), il doit d’abord poser ce qu’il tient.',
      entities, entity => entity.hold?.hands === 2,
      on => apply(entity => {
        if (!handGesture(entity) || entity.mechanism?.type === 'item' || entity.mesh?.lock) return undefined;
        const { hold: _hold, ...next } = entity;
        void _hold;
        return (on ? { ...next, hold: { hands: 2 } } : next) as Entity;
      }, 'Deux mains'), 'hands'));
    const use = active.mechanism ? MECHANISM_USE[active.mechanism.type] : undefined;
    if (use) handling.push(hint(use));
    if (handling.length) nodes.push(el('fieldset', { className: 'mesh-group' }, el('legend', {}, 'Interaction'), ...handling));

    if (settings.optics) nodes.push(el('fieldset', { className: 'mesh-group' }, el('legend', {}, 'Lasers et projecteur'),
      check('Arrête la lumière', 'Rayons laser, projection de la photo, visée de l’appareil et lampes. Décoché : une vitre.', entities, entity => entity.solid && entity.mesh?.optics !== false,
        on => apply(entity => (entity.solid ? withMesh(entity, { optics: on ? undefined : false }) : undefined), 'Lumière'), 'optics')));

    if (settings.shadows) nodes.push(el('fieldset', { className: 'mesh-group' }, el('legend', {}, 'Éclairage et ombres'),
      check('Projette une ombre', 'Ombre portée par les lumières du niveau.', entities, entity => entity.castShadow ?? entity.solid,
        on => apply(entity => (meshSettings(entity, room).shadows ? { ...entity, castShadow: on } : undefined), 'Ombre portée'), 'cast'),
      check('Reçoit les ombres', 'Les ombres du niveau se dessinent sur lui.', entities, entity => entity.mesh?.receiveShadow !== false,
        on => apply(entity => (meshSettings(entity, room).shadows ? withMesh(entity, { receiveShadow: on ? undefined : false }) : undefined), 'Ombres reçues'), 'receive')));

    if (settings.visibility) nodes.push(check('Mesh visible en jeu', 'Décoché : non dessiné en jeu (un mur invisible garde ses collisions). L’éditeur le montre toujours.', entities, entity => !entity.mesh?.hidden,
      on => apply(entity => (meshSettings(entity, room).visibility ? withMesh(entity, { hidden: on ? undefined : true }) : undefined), 'Visibilité'), 'visible'));
    // The comic outline of an object (lot GR-6): taken away for a piece meant to blend in.
    const outlined = entities.filter(entity => outlinable(entity));
    if (outlined.length) nodes.push(check('Contour noir', 'Trait du mode BD autour de l’objet et à son pied. Décoché : l’objet se fond dans le décor (énigme).', outlined, entity => entity.mesh?.outline !== false,
      on => apply(entity => (outlinable(entity) ? withMesh(entity, { outline: on ? undefined : false }) : undefined), 'Contour'), 'outline'));
    if (kind === 'trigger') nodes.push(hint('Invisible en jeu : actif tant que le robot est dedans. Sa sortie se relie dans « Fonctionnement ».'));

    // Debug view of the colliders (the engine's boxes, coloured by kind).
    const view = el('button', { type: 'button', className: 'mesh-debug', title: 'Montre dans la vue les boîtes que teste le moteur : vert 1 boîte, jaune 2 à 4, orange 5 à 12, rouge plus ; cyan le robot passe ; gris sans collision ; violet déclencheur.' }, collisionView.shown() ? 'Masquer les collisions' : 'Voir les collisions');
    view.setAttribute('aria-pressed', String(collisionView.shown()));
    view.onclick = () => {
      collisionView.set(!collisionView.shown());
      render(true);
    };
    nodes.push(view);
    body.replaceChildren(...nodes);
    summary.textContent = many ? `· ${entities.length} objets` : `· ${meshKindLabels[kind]}`;
  }

  const stop = editor.onChange(() => render());
  render(true);
  return {
    render: () => render(true),
    dispose() {
      stop();
      if (collisionView.shown()) collisionView.set(false);
    },
  };
}
