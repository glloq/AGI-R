import { createPiece, pieceMount } from '../content/pieces';
import { insertPrefab } from '../content/prefabs';
import type { Entity } from '../content/room';
import type { Face } from '../content/surface-materials';
import { describeError } from '../content/validation-messages';
import { aimEntity, placeOn, surfaceHit, type SurfaceHit } from '../runtime/placement';
import { pickEntity, snap } from '../runtime/editor-pick';
import { ports } from '../content/room';
import { proposeLink } from '../content/room-edit';
import { inferParents } from '../content/hierarchy';
import type { mountSandboxEditor } from './sandbox-editor';
import type { startSession } from './session';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Session = ReturnType<typeof startSession>;
type Vec3 = [number, number, number];

/** What a drop at the cursor would do: a new entity, a prefab, or a material on one face. */
type Proposal =
  | { kind: 'entity'; entity: Entity; valid: boolean; reason?: string }
  | { kind: 'prefab'; key: string; at: Vec3; valid: boolean; reason?: string }
  | { kind: 'material'; target: Entity; face: Face; material: string; valid: boolean; reason?: string };

/** The face of a box as a thin box, for the material preview. */
function faceBox(entity: Entity, hit: SurfaceHit) {
  const axis = hit.normal.findIndex(value => value !== 0);
  const size = [...entity.size] as Vec3;
  const position = [...entity.position] as Vec3;
  size[axis] = 0.02;
  position[axis] = entity.position[axis]! + hit.normal[axis]! * entity.size[axis]! / 2;
  return { position, size };
}

/**
 * Studio tools working in the 3D view: drop catalogue elements on the surface under the cursor
 * (green or red preview), paint a material on one face, aim a spot or projector at a point,
 * and move the robot start. Every change goes through the editor (schema, undo).
 */
export function mountStudioTools(stage: HTMLElement, editor: Editor, session: () => Session) {
  let tool: 'aim' | 'spawn' | 'link' | undefined;
  const controller = new AbortController();

  function hitAt(x: number, y: number, ignore?: string) {
    const room = editor.document;
    if (!room) return undefined;
    const { origin, direction } = session().edit.ray(x, y);
    // Walls and ceiling cut away by the editor camera let the pointer reach the room behind.
    const cut = session().edit.cutaway;
    const visible = cut.size ? { entities: room.entities.filter(entity => !cut.has(entity.id)) } : room;
    return surfaceHit(visible, origin as Vec3, direction as Vec3, ignore);
  }

  function propose(choice: string, x: number, y: number): Proposal | undefined {
    const room = editor.document;
    const hit = hitAt(x, y);
    if (!room || !hit) return undefined;
    if (choice.startsWith('material:')) {
      const material = choice.slice(9);
      const target = hit.entity;
      const reason = target.model ? 'Cet objet garde son modèle du kit : choisissez un mur, un sol ou un bloc.'
        : target.mechanism ? 'Un mécanisme garde son apparence du kit.' : undefined;
      return { kind: 'material', target, face: hit.face, material, valid: !reason, reason };
    }
    if (choice.startsWith('prefab:')) {
      const floor = hit.normal[1] > 0.5;
      const at: Vec3 = [snap(hit.point[0], editor.grid), Number(hit.point[1].toFixed(3)), snap(hit.point[2], editor.grid)];
      return { kind: 'prefab', key: choice.slice(7), at, valid: floor, reason: floor ? undefined : 'Un prefab se pose sur une surface horizontale.' };
    }
    try {
      const entity = createPiece(room, choice, hit.point[0], hit.point[2]);
      const placed = placeOn(room, entity, hit, pieceMount(choice), editor.grid);
      // Linked to what it was dropped on (table, wall, ceiling): it follows it in the editor.
      return { kind: 'entity', ...placed, entity: { ...placed.entity, parent: hit.entity.id } };
    } catch (error) {
      return { kind: 'entity', entity: createPiece(room, 'block'), valid: false, reason: describeError(error) };
    }
  }

  function show(proposal: Proposal | undefined) {
    const edit = session().edit;
    if (!proposal) return edit.ghost();
    if (proposal.kind === 'entity') edit.ghost({ position: proposal.entity.position, size: proposal.entity.size }, proposal.valid);
    else if (proposal.kind === 'prefab') edit.ghost({ position: [proposal.at[0], proposal.at[1] + 0.15, proposal.at[2]], size: [0.3, 0.3, 0.3] }, proposal.valid);
    else {
      const target = proposal.target;
      const normal: Vec3 = [0, 0, 0];
      const axis = { top: 1, bottom: 1, east: 0, west: 0, north: 2, south: 2 }[proposal.face];
      normal[axis] = proposal.face === 'top' || proposal.face === 'east' || proposal.face === 'south' ? 1 : -1;
      edit.ghost(faceBox(target, { entity: target, point: [0, 0, 0], normal, face: proposal.face }), proposal.valid);
    }
  }

  function apply(proposal: Proposal) {
    const room = editor.document;
    if (!room) return false;
    if (!proposal.valid) {
      editor.report(proposal.reason ?? 'Placement impossible ici.');
      return false;
    }
    if (proposal.kind === 'entity') return editor.commit({ ...room, entities: [...room.entities, proposal.entity] }, proposal.entity.id);
    if (proposal.kind === 'prefab') {
      try {
        const inserted = insertPrefab(room, proposal.key, proposal.at);
        const added = inserted.entities.filter(entity => !room.entities.some(item => item.id === entity.id)).map(entity => entity.id);
        return editor.commit(inferParents(inserted, added));
      } catch (error) {
        editor.report(describeError(error));
        return false;
      }
    }
    const { target, face, material } = proposal;
    const surface = target.surface ?? { material: 'concrete', tint: target.color };
    const next: Entity = { ...target, surface: { ...surface, faces: { ...surface.faces, [face]: { material } } } };
    return editor.commit({ ...room, entities: room.entities.map(item => item.id === target.id ? next : item) }, target.id);
  }

  // Pointer tools: the next click in the view aims the selection or moves the robot start. The
  // listener sits on the stage's parent (capture) so it runs before the editor's selection.
  (stage.parentElement ?? stage).addEventListener('pointerdown', event => {
    if (!tool || !editor.editing || event.button !== 0 || !(event.target instanceof HTMLCanvasElement)) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    const room = editor.document!;
    const current = editor.selection;
    const chosen = tool;
    tool = undefined;
    stage.querySelector('canvas')?.removeAttribute('data-studio-tool');
    if (chosen === 'link' && current) {
      // Wire: the clicked object that receives signals (nearest along the ray) becomes the destination.
      const { origin, direction } = session().edit.ray(event.clientX, event.clientY);
      const receivers = room.entities.filter(item => item.id !== current.id && item.mechanism && ports[item.mechanism.type].inputs);
      const target = pickEntity({ entities: receivers }, origin as Vec3, direction as Vec3);
      if (!target) {
        editor.report('Aucun objet récepteur sous le curseur (porte, voyant, porte logique…).');
        return;
      }
      const proposal = proposeLink(room, current.id, target.id);
      if ('reason' in proposal) editor.report(proposal.reason);
      else if (editor.commit({ ...room, links: [...room.links, proposal.link] }, current.id)) {
        editor.report(`Relié : « ${current.label} » → « ${target.label} » (entrée ${proposal.link.input}).`);
      }
      return;
    }
    const hit = hitAt(event.clientX, event.clientY, chosen === 'aim' ? current?.id : undefined);
    if (!hit) return;
    if (chosen === 'aim' && current) {
      editor.commit({ ...room, entities: room.entities.map(item => item.id === current.id ? aimEntity(item, hit.point) : item) }, current.id);
    } else if (chosen === 'spawn') {
      if (hit.normal[1] < 0.5) {
        editor.report('Le départ du robot se place sur une surface horizontale.');
        return;
      }
      editor.commit({ ...room, spawn: [snap(hit.point[0], editor.grid), Number(hit.point[1].toFixed(3)), snap(hit.point[2], editor.grid)] });
    }
  }, { capture: true, signal: controller.signal });
  window.addEventListener('keydown', event => {
    if (tool && event.key === 'Escape') {
      tool = undefined;
      stage.querySelector('canvas')?.removeAttribute('data-studio-tool');
    }
  }, { signal: controller.signal });

  return {
    /** Updates the drop preview for the element being dragged; returns whether a drop is possible. */
    preview(choice: string, x: number, y: number) {
      if (!editor.editing) return false;
      const proposal = propose(choice, x, y);
      show(proposal);
      return proposal !== undefined;
    },
    drop(choice: string, x: number, y: number) {
      if (!editor.editing) return false;
      session().edit.ghost();
      const proposal = propose(choice, x, y);
      return proposal ? apply(proposal) : false;
    },
    clear() {
      if (editor.editing) session().edit.ghost();
    },
    /** Arms a pointer tool: 'aim' (spot or projector of the selection), 'spawn' or 'link' (wire from the selection). */
    arm(kind: 'aim' | 'spawn' | 'link') {
      const current = editor.selection;
      if (kind === 'link') {
        if (!current?.mechanism || !ports[current.mechanism.type].output) {
          editor.report('Sélectionnez d’abord un objet qui émet un signal (interrupteur, plaque, capteur…).');
          return false;
        }
        tool = kind;
        stage.querySelector('canvas')?.setAttribute('data-studio-tool', kind);
        editor.report(`Cliquez l’objet qui doit recevoir le signal de « ${current.label} » (Échap pour annuler).`);
        return true;
      }
      if (kind === 'aim' && !(current?.mechanism?.type === 'projector' || (current?.mechanism?.type === 'light' && current.mechanism.kind === 'spot'))) {
        editor.report('Sélectionnez d’abord un spot ou un projecteur.');
        return false;
      }
      tool = kind;
      stage.querySelector('canvas')?.setAttribute('data-studio-tool', kind);
      editor.report(kind === 'aim' ? 'Cliquez le point à viser dans la vue (Échap pour annuler).' : 'Cliquez le sol où le robot doit démarrer (Échap pour annuler).');
      return true;
    },
    dispose() { controller.abort(); },
  };
}

