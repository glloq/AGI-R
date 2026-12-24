import { isAmbiencePoint } from '../content/pieces';
import type { Entity, Room } from '../content/room';
import {
  allowedKinds, allowedLods, chosenLod, effectiveLod, lodLabels, meshKind, meshKindLabels, meshSettings, physicsLabels, physicsMode,
  outlinable, toKind, toLod, toPhysics, withMesh, type CollisionLod, type MeshKind,
} from '../content/mesh-config';
import { compoundBoxes, hasBakeGeometry, lodBoxes } from './collision-geometry';
import { el, hint } from './dom';
import { physicsSection } from './physics-panel';
import { PHYSICS_RANGES } from '../content/physics-materials';
import { withPhysics } from '../content/physics-authoring';
import { canThrow, handGesture } from '../content/hand-traits';
import { holdSummary, LIFT } from '../content/robot-modes';
import { icon } from './icons';
import type { mountSandboxEditor } from './sandbox-editor';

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
  'push-block': 'Le robot le pousse en roulant contre lui.',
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

  /** The selected entities, the active one first. */
  const selection = (): Entity[] => {
    const room = editor.document;
    if (!room) return [];
    return editor.selectedIds.flatMap(id => room.entities.find(entity => entity.id === id) ?? []);
  };

  /**
   * Applies `change` to every selected entity it suits (`undefined`: left as it is), as one change
   * of the room. Reports how many were left out (locked or of another kind).
   */
  function apply(change: (entity: Entity, room: Room) => Entity | undefined, what: string) {
    const room = editor.document;
    if (!room) return;
    const ids = new Set(editor.selectedIds);
    let changed = 0;
    let skipped = 0;
    let failure = '';
    const entities = room.entities.map(entity => {
      if (!ids.has(entity.id)) return entity;
      try {
        const next = change(entity, room);
        if (!next || next === entity) {
          skipped++;
          return entity;
        }
        changed++;
        return next;
      } catch (error) {
        skipped++;
        failure = error instanceof Error ? error.message : String(error);
        return entity;
      }
    });
    if (!changed) {
      editor.report(failure || `${what} : aucun objet de la sélection ne l’accepte.`);
      render(true);
      return;
    }
    if (editor.commit({ ...room, entities }) && (skipped || failure)) {
      editor.report(`${what} : ${changed} objet(s) modifié(s), ${skipped} laissé(s) tel(s) quel(s)${failure ? ` (${failure})` : ''}.`);
    }
  }

  const select = (label: string, options: readonly [string, string][], value: string, change: (value: string) => void, mixed = false) => {
    const control = el('select', {});
    if (mixed) control.add(new Option('— valeurs mixtes —', ''));
    for (const [id, text] of options) control.add(new Option(text, id));
    control.value = mixed ? '' : value;
    control.onchange = () => { if (control.value) change(control.value); };
    return el('label', {}, label, control);
  };

  /** A checkbox over the selection: ticked when all are, mixed when some are. */
  const check = (label: string, title: string, entities: readonly Entity[], read: (entity: Entity) => boolean, change: (on: boolean) => void, key: string) => {
    const box = el('input', { type: 'checkbox' });
    const values = entities.map(read);
    box.checked = values.every(Boolean);
    box.indeterminate = !box.checked && values.some(Boolean);
    box.dataset.meshSetting = key;
    box.onchange = () => change(box.checked);
    const line = el('label', { className: 'inline', title }, box, ` ${label}`);
    return line;
  };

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
    const key = JSON.stringify(entities.map(entity => [entity.id, entity.solid, entity.mesh, entity.physics, entity.shape, entity.colliders?.length, entity.mechanism?.type, entity.castShadow, entity.grippable, entity.hold, entity.model]));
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
      const lodField = select('Collision LOD', options, chosen, value => apply(entity => {
        if (entity.mesh?.lock || meshKind(entity) !== kind) return undefined;
        const lod = value as Exclude<CollisionLod, 'none'>;
        const boxes = lodBoxes(entity, lod);
        if (lod !== 'primitive' && lod !== 'auto' && !boxes) throw new Error(`« ${entity.label} » : pas de boîtes pour ce LOD.`);
        return toLod(entity, lod, boxes);
      }, 'Collision LOD'), many && new Set(entities.map(chosenLod)).size > 1);
      const lodSelect = lodField.querySelector('select')!;
      lodSelect.disabled = active.mesh?.lock === true;
      lodSelect.dataset.meshSetting = 'lod';
      const lock = el('button', { type: 'button', className: 'icon-button has-icon mesh-lock', title: 'Verrouiller le LOD : objet critique pour une énigme. Ni un groupe, ni une sélection multiple, ni un changement de modèle ne le change.' });
      lock.innerHTML = icon('lock');
      lock.setAttribute('aria-label', 'Verrouiller le Collision LOD');
      lock.setAttribute('aria-pressed', String(locked));
      lock.dataset.meshSetting = 'lock';
      lock.onclick = () => apply(entity => (meshSettings(entity, room).lock ? withMesh(entity, { lock: locked ? undefined : true }) : undefined), 'Verrouillage du LOD');
      const boxes = active.colliders?.length ?? 1;
      nodes.push(el('div', { className: 'mesh-lod-row' }, lodField, lock));
      nodes.push(hint(resolved === 'primitive' ? 'Collision : la boîte de l’objet.' : `Collision : ${boxes} boîte(s)${kind === 'geometric' ? ' calculée(s) depuis le maillage' : ' du modèle'}.${kind === 'geometric' && !geometry ? ' Pas de maillage du kit : recalcul impossible.' : ''}`));
    }

    // A pushed block is chosen with « Poussable par R-01 » (Interaction, POUSSE-1); else its mode is read.
    if (settings.physics && !settings.pushChoice) {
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
    const blocks = (entity: Entity) => entity.solid || entity.shape === 'ramp' || entity.shape === 'stairs';
    if (settings.camera) collisions.push(check('Collision avec la caméra', 'Décoché : la caméra passe au travers au lieu de se rapprocher.', entities, entity => blocks(entity) && entity.mesh?.camera !== false,
      on => apply(entity => (blocks(entity) ? withMesh(entity, { camera: on ? undefined : false }) : undefined), 'Collision avec la caméra'), 'camera'));
    if (collisions.length) nodes.push(el('fieldset', { className: 'mesh-group' }, el('legend', {}, 'Collisions'), ...collisions));

    // Interaction and handling by the robot.
    const handling: HTMLElement[] = [];
    if (settings.grip) {
      // MAINS-3: whether R-01 takes it (G), and with one hand or both; « Auto » leaves it to the size.
      const how = (entity: Entity) => (entity.grippable ? entity.hold?.how ?? 'auto' : 'none');
      const line = select('Prise par R-01 (G)', [['none', 'Aucune'], ['auto', 'Auto, selon la taille'], ['one', 'Une main'], ['both', 'Deux mains'], ['heavy', 'Lourd, au ras du sol']], how(active),
        value => apply(entity => {
          if (!meshSettings(entity, room).grip) return undefined;
          const { grippable: _grippable, hold: _hold, ...next } = entity;
          void _grippable; void _hold;
          // What R-01 pushes keeps its mass: it has more to do than be lifted.
          if (value === 'none') return entity.mechanism ? next as Entity : withPhysics(next as Entity, { mass: undefined });
          const hold = { ...(value !== 'auto' ? { how: value } : {}), ...(entity.grippable && entity.hold?.throw !== undefined ? { throw: entity.hold.throw } : {}) };
          return { ...next, grippable: true, ...(Object.keys(hold).length ? { hold } : {}) } as Entity;
        }, 'Prise'), entities.some(entity => how(entity) !== how(active)));
      line.title = active.mechanism ? 'R-01 le pousse au sol, et le prend dans ses mains pour le poser, le lancer ou l’empiler : 60 cm de large et 90 cm de haut au plus.' : 'Objet non solide : 24 cm au plus à une main, 45 cm à deux mains. Il se pose au sol ou sur un meuble à portée des bras : 50 cm de haut en tank debout, 1,08 m en humanoïde.';
      line.querySelector('select')!.dataset.meshSetting = 'grip';
      handling.push(line);
      if (active.grippable) {
        // MAINS-4: its mass, and what each mode of R-01 makes of it (what it pushes has its own among its physical properties).
        const [least, most] = [PHYSICS_RANGES.mass[0], Math.max(...Object.values(LIFT).map(({ heavy }) => heavy))];
        const mass = el('input', { type: 'number', min: String(least), max: String(PHYSICS_RANGES.mass[1]), step: 'any', placeholder: 'léger' });
        mass.value = entities.some(entity => entity.physics?.mass !== active.physics?.mass) ? '' : String(active.physics?.mass ?? '');
        mass.dataset.meshSetting = 'grip-mass';
        mass.onchange = () => {
          const typed = mass.value.trim() === '' ? undefined : Number(mass.value);
          if (typed !== undefined && !Number.isFinite(typed)) return;
          apply(entity => (entity.grippable ? withPhysics(entity, { mass: typed === undefined ? undefined : Math.max(least, Math.min(PHYSICS_RANGES.mass[1], typed)) }) : undefined), 'Masse');
        };
        if (active.mechanism) handling.push(hint(holdSummary(active)));
        else handling.push(el('label', { title: `Vide : un objet léger. Au-delà de ${most} kg, R-01 ne le lève pas.` }, 'Masse (kg)', mass), hint(holdSummary(active)));
        // MAINS-8: all but the optical parts, unless the author says otherwise.
        handling.push(check('Se lance (G maintenu)', 'R-01 le lance là où regarde sa tête : 2 m au plus en tank debout, 3,5 m en humanoïde, moins à deux mains ou s’il est lourd. Tombé dans une fosse, il revient où il était.',
          entities, canThrow,
          on => apply(entity => {
            if (!entity.grippable) return undefined;
            const { hold, ...next } = entity;
            const { throw: _throw, ...rest } = hold ?? {};
            void _throw;
            const kept = { ...rest, ...(on === canThrow(next) ? {} : { throw: on }) };
            return (Object.keys(kept).length ? { ...next, hold: kept } : next) as Entity;
          }, 'Se lance'), 'throw'));
      }
    }
    if (settings.pushChoice) handling.push(check('Poussable par R-01', 'Le robot le pousse en roulant contre lui ; il tombe d’un rebord. Masse et matière se règlent dans « Propriétés physiques ». Au plus 15 par pièce sur un PC modeste.',
      entities, entity => entity.mechanism?.type === 'push-block',
      on => apply((entity, current) => {
        if (!meshSettings(entity, current).pushChoice || entity.mesh?.lock) return undefined;
        return toPhysics(entity, on ? 'dynamic' : 'static');
      }, 'Poussable par R-01'), 'push'));
    // MAINS-7: a control both hands work.
    if (handGesture(active) && active.mechanism?.type !== 'item') handling.push(check('Se fait à deux mains', 'R-01 y met ses deux mains. Quand « Les mains prises n’actionnent rien » est coché (Réglages du niveau › Robot), il doit d’abord poser ce qu’il tient.',
      entities, entity => entity.hold?.hands === 2,
      on => apply(entity => {
        if (!handGesture(entity) || entity.mechanism?.type === 'item' || entity.mesh?.lock) return undefined;
        const { hold: _hold, ...next } = entity;
        void _hold;
        return (on ? { ...next, hold: { hands: 2 } } : next) as Entity;
      }, 'Deux mains'), 'hands'));
    // MAINS-5: a pushed block may be held too, to pull it or turn it.
    if (active.mechanism?.type === 'push-block') handling.push(check('Se traîne aussi (G)', 'R-01 le tient par les mains : il le pousse, le tire et le tourne avec lui. Une main jusqu’à 10 kg, deux au-delà ; 40 kg au plus en tank debout, 25 kg en humanoïde.',
      entities, entity => entity.hold?.how === 'drag',
      on => apply(entity => {
        if (entity.mechanism?.type !== 'push-block' || entity.mesh?.lock) return undefined;
        // Carried or dragged: G does one of them.
        const { hold: _hold, grippable: _grippable, ...next } = entity;
        void _hold; void _grippable;
        return (on ? { ...next, hold: { how: 'drag' } } : next) as Entity;
      }, 'Se traîne'), 'drag'));
    const use = active.mechanism ? MECHANISM_USE[active.mechanism.type] : undefined;
    if (use) handling.push(hint(use));
    if (handling.length) nodes.push(el('fieldset', { className: 'mesh-group' }, el('legend', {}, 'Interaction'), ...handling));

    if (settings.optics) nodes.push(el('fieldset', { className: 'mesh-group' }, el('legend', {}, 'Lasers et projecteur'),
      check('Arrête la lumière', 'Rayons laser, projection de la photo, visée de l’appareil et lampes. Décoché : une vitre.', entities, entity => entity.solid && entity.mesh?.optics !== false,
        on => apply(entity => (entity.solid ? withMesh(entity, { optics: on ? undefined : false }) : undefined), 'Lumière'), 'optics')));

    if (settings.shadows) nodes.push(el('fieldset', { className: 'mesh-group' }, el('legend', {}, 'Éclairage et ombres'),
      check('Projette une ombre', 'Ombre portée par les lumières de la salle.', entities, entity => entity.castShadow ?? entity.solid,
        on => apply(entity => (meshSettings(entity, room).shadows ? { ...entity, castShadow: on } : undefined), 'Ombre portée'), 'cast'),
      check('Reçoit les ombres', 'Les ombres de la salle se dessinent sur lui.', entities, entity => entity.mesh?.receiveShadow !== false,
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
