import { outsideRooms, outsideText } from '../content/level-play-checks';
import { isProjector } from '../content/projectors';
import { aimProjector } from '../runtime/projected-picture';
import { toolName } from '../content/equipment';
import { handGesture, handGets, HULL } from '../content/hand-traits';
import { createPiece, pieceMount, socketCompanion } from '../content/pieces';
import { withFreshLabels } from '../content/fresh-label';
import { insertPrefab, leadOf } from '../content/prefabs';
import type { Entity, Room } from '../content/room';
import { describeError } from '../content/validation-messages';
import { aimEntity, placeBeside, placeOn, surfaceHit, type SurfaceHit } from '../runtime/placement';
import { lengthened } from '../content/belt-length';
import { astride } from '../runtime/on-belt';
import { pickEntity, snap } from '../runtime/editor-pick';
import { startCapsule } from './robot-settings';
import { covers, placeEnd } from './source-place';
import { footOfWall, wallBeside } from './drop-aside';
import { ROBOT_OBJECT, robotObject } from './robot-object';
import { ports } from '../content/room';
import { freelyTurnable, proposeLink, turnAssembly } from '../content/room-edit';
import { mountTilePlacing } from './tile-placing';
import { inferParents } from '../content/hierarchy';
import type { mountSandboxEditor } from './sandbox-editor';
import type { startSession } from './session';

/** How high (m) a piece found its wall hangs: its own height, or an eye's for a screen or a lamp of the kit, known by its size only. */
function hangingHeight(piece: Entity): number {
  if (piece.position[1] > piece.size[1] / 2 + 0.01) return piece.position[1];
  const kind = piece.mechanism?.type;
  // R-01 answers an intercom by hand.
  if (piece.model === 'intercom') return 0.6;
  if (kind === 'light' || kind === 'speaker') return 1.6;
  return piece.zia || piece.screen || piece.model === 'projection-screen' || kind === 'lamp' ? Math.max(1.3, piece.size[1] / 2 + 0.6) : 0;
}

type Editor = ReturnType<typeof mountSandboxEditor>;
type Session = ReturnType<typeof startSession>;
type Vec3 = [number, number, number];

/** What a drop at the cursor would do: a new entity or a prefab. */
type Proposal =
  | { kind: 'entity'; entity: Entity; valid: boolean; reason?: string; companion?: Entity; onBelt?: true; onWall?: true; longer?: number }
  | { kind: 'prefab'; key: string; at: Vec3; turn?: number; valid: boolean; reason?: string };

/** A wall control placed by a click sits at least this high (m): the prefabs of the repository use 0.3 to 0.5. */
const HAND_HEIGHT = 0.35;
/** What hangs on a wall unless the author looks at something else that carries it (a table, a machine). */
const UPRIGHT: ReadonlySet<string> = new Set(['speaker', 'light', 'lamp', 'receiver', 'facing-sensor']);
/** A camera placed by a click watches from above R-01 (LIENS-17). */
const WATCH_HEIGHT = 1.6;

/**
 * Studio tools working in the 3D view: drop catalogue elements on the surface under the cursor
 * (green or red preview), aim a spot or projector at a point, and move the robot start.
 * Materials are settings of the selection (inspector), not catalogue drops. Every change goes through the editor (schema, undo).
 */
export function mountStudioTools(stage: HTMLElement, editor: Editor, session: () => Session) {
  let tool: 'aim' | 'spawn' | 'link' | 'point' | undefined;
  /** What waits for the point the next click gives (`pickPoint`). */
  let picked: ((point: Vec3, entity: Entity) => void) | undefined;
  const controller = new AbortController();
  /**
   * The start being dragged (greg 2026-12-11, réponse 201): R-01 itself, or the capsule it starts
   * in; the floor under the pointer is where it goes, shown by a ghost, one step of undo on release.
   */
  let startDrag: { pointer: number; x: number; y: number; moved: boolean; drag: boolean; capsule?: Entity; to?: Vec3; valid: boolean } | undefined;

  /** Set while a plan covers the view: draws there what is about to be placed. */
  let planShow: ((box: { position: Vec3; size: Vec3 } | undefined, valid: boolean) => void) | undefined;
  /** Set while a plan covers the view: the ray of a page point (undefined: the 3D view's). */
  let planRay: ((x: number, y: number) => { origin: Vec3; direction: Vec3 } | undefined) | undefined;

  function hitAt(x: number, y: number, ignore?: string) {
    const room = editor.document;
    if (!room) return undefined;
    // The plan shown in place of the 3D view (lot PV-3b, docs/91): a ray straight down at the
    // ground point under the pointer, so the catalogue adds on the plan where it is aimed.
    const { origin, direction } = planRay?.(x, y) ?? session().edit.ray(x, y);
    // Walls and ceiling cut away by the editor camera let the pointer reach the room behind.
    const cut = session().edit.cutaway;
    const visible = cut.size ? { entities: room.entities.filter(entity => !cut.has(entity.id)) } : room;
    return surfaceHit(visible, origin as Vec3, direction as Vec3, ignore);
  }

  const onLine = ({ entity, on, valid, reason, longer }: NonNullable<ReturnType<typeof astride>>): Proposal => ({ kind: 'entity', entity: { ...entity, parent: on }, valid, ...(reason ? { reason } : {}), onBelt: true, ...(longer ? { longer } : {}) });

  const propose = (choice: string, x: number, y: number) => proposeOn(choice, hitAt(x, y));

  function proposeOn(choice: string, hit: SurfaceHit | undefined, turn = 0): Proposal | undefined {
    const room = editor.document;
    if (!room || !hit) return undefined;
    // The editor hides the ceilings: a hanging poster (lot AF-5) or a ceiling lamp (lot LAMPES-1,
    // greg 2026-12-18) aimed at the floor goes to the ceiling straight above that point.
    if (pieceMount(choice) === 'ceiling' && hit.normal[1] > 0.5) {
      // The ceiling itself, not the underside of a table or a shelf on the way up.
      const shell = { entities: room.entities.filter(entity => entity.structure === 'ceiling' || entity.structure === 'floor' || /ceiling|plafond/.test(entity.id)) };
      hit = surfaceHit(shell, [hit.point[0], hit.point[1] + 0.01, hit.point[2]], [0, 1, 0]) ?? hit;
    }
    if (choice.startsWith('prefab:')) {
      const floor = hit.normal[1] > 0.5;
      const at: Vec3 = [snap(hit.point[0], editor.grid), Number(hit.point[1].toFixed(3)), snap(hit.point[2], editor.grid)];
      return { kind: 'prefab', key: choice.slice(7), at, turn, valid: floor, reason: floor ? undefined : 'Un prefab se pose sur une surface horizontale.' };
    }
    try {
      const entity = createPiece(room, choice, hit.point[0], hit.point[2]);
      // A machine of a production line stands astride the belt it is aimed at, not on it (docs/172).
      const line = astride(room, entity, hit, editor.grid);
      if (line) return onLine(line);
      const placed = placeOn(room, entity, hit, pieceMount(choice), editor.grid, turn);
      // Linked to what it was dropped on (table, wall, ceiling): it follows it in the editor.
      const proposal: Proposal = { kind: 'entity', ...placed, entity: { ...placed.entity, parent: hit.entity.id }, ...(Math.abs(hit.normal[1]) < 0.5 ? { onWall: true } : {}) };
      const companion = placed.valid ? companionOf(placed.entity, hit.normal as Vec3) : undefined;
      return companion ? { ...proposal, companion } : proposal;
    } catch (error) {
      return { kind: 'entity', entity: createPiece(room, 'block'), valid: false, reason: describeError(error) };
    }
  }

  /**
   * What a drag lets go here (CONTROLE-2): where it is aimed, else the support it waits for just
   * beside. What stands goes to the foot of the wall under the pointer, what hangs on the wall next
   * to the floor under it. The preview shows that place while the tile is dragged.
   */
  function proposeDrop(choice: string, x: number, y: number, turn = 0): Proposal | undefined {
    const room = editor.document;
    const hit = hitAt(x, y);
    const first = proposeOn(choice, hit, turn);
    if (!room || !hit || !first || first.valid) return first;
    const mount = choice.startsWith('prefab:') ? 'floor' : pieceMount(choice);
    let aside: Proposal | undefined;
    if (mount !== 'wall' && Math.abs(hit.normal[1]) < 0.5) {
      // A ceiling lamp too: from that floor point, `proposeOn` goes up to the ceiling.
      aside = proposeOn(choice, footOfWall(room, hit, sizeOf(first), editor.grid), turn);
    } else if (mount === 'wall' && hit.normal[1] > 0.5 && first.kind === 'entity') {
      const usual = hangingHeight(createPiece(room, choice)) || 1.3;
      const control = handGesture(first.entity) !== undefined;
      // A control goes where R-01's hands reach it, anything else at its usual height.
      const heights = control ? Array.from({ length: 20 }, (_, step) => HAND_HEIGHT + step * 0.05) : [usual];
      for (const height of heights) {
        const found = proposeOn(choice, wallBeside(room, hit, height));
        if (!found?.valid || (control && found.kind === 'entity' && !inHands(found.entity, height))) continue;
        aside = found;
        break;
      }
    }
    return aside?.valid ? aside : first;
  }

  /** The size of what a proposal adds, all its objects together. */
  function sizeOf(proposal: Proposal): Vec3 {
    // Around the point it is put at: an assembly is not always centred on it.
    const from = proposal.kind === 'entity' ? proposal.entity.position : proposal.at;
    return [0, 1, 2].map(axis => 2 * Math.max(0, ...added(proposal).map(entity => Math.abs(entity.position[axis]! - from[axis]!) + entity.size[axis]! / 2))) as Vec3;
  }

  /** Whether R-01 standing up works a control at this height (m) with its hands. */
  const inHands = (entity: Entity, height: number) => height >= HAND_HEIGHT && handGets('tall', HULL, height - entity.size[1] / 2, height + entity.size[1] / 2);

  /**
   * The object a socket waits for, posed with it when the room has none (lot ACT-1): on the floor
   * 45 cm in front of a wall socket, or beside a floor one, so R-01 finds it at once.
   */
  function companionOf(socket: Entity, normal: Vec3): Entity | undefined {
    const room = editor.document;
    if (!room || socket.mechanism?.type !== 'socket') return undefined;
    const wall = Math.abs(normal[1]) < 0.5;
    const [sx, sy, sz] = socket.position;
    const x = sx! + (wall ? normal[0] * 0.45 : 0.4);
    const z = sz! + (wall ? normal[2] * 0.45 : 0);
    const item = socketCompanion(room, socket, Number(x.toFixed(3)), Number(z.toFixed(3)));
    if (!item) return undefined;
    const floor = surfaceHit(room, [x, sy! + 0.05, z], [0, -1, 0]);
    const y = (floor?.point[1] ?? 0) + item.size[1] / 2 + 0.001;
    return { ...item, position: [item.position[0], Number(y.toFixed(3)), item.position[2]] };
  }

  function show(proposal: Proposal | undefined) {
    const edit = session().edit;
    if (!proposal) return edit.ghost();
    if (proposal.kind === 'entity') edit.ghost({ position: proposal.entity.position, size: proposal.entity.size }, proposal.valid);
    else edit.ghost({ position: [proposal.at[0], proposal.at[1] + 0.15, proposal.at[2]], size: [0.3, 0.3, 0.3] }, proposal.valid);
  }

  /** The level with a prefab in it, turned as the author turned it before placing it. */
  function withPrefab(room: Room, { key, at, turn }: Proposal & { kind: 'prefab' }) {
    const inserted = insertPrefab(room, key, at);
    if (!turn) return inserted;
    const known = new Set(room.entities.map(entity => entity.id));
    return { ...inserted, entities: [...inserted.entities.filter(entity => known.has(entity.id)), ...turnAssembly(inserted.entities.filter(entity => !known.has(entity.id)), at, turn)] };
  }

  function apply(proposal: Proposal) {
    const room = editor.document;
    if (!room) return false;
    if (!proposal.valid) {
      editor.refuse(proposal.reason ?? 'Placement impossible ici.');
      return false;
    }
    if (proposal.kind === 'entity') {
      // A line that has no place left goes on: its belt is made longer in the same step (docs/172).
      const base = proposal.longer ? lengthened(room, proposal.entity.parent!, proposal.longer) : room;
      if (typeof base === 'string') { editor.refuse(base); return false; }
      const done = editor.commit({ ...base, entities: [...base.entities, ...withFreshLabels(room, [proposal.entity, ...proposal.companion ? [proposal.companion] : []])] }, proposal.entity.id);
      // LIENS-23: said at once, not only in « À vérifier ».
      const outside = done && editor.document && outsideRooms(editor.document).find(item => item.id === proposal.entity.id);
      if (outside) editor.report(outsideText(outside.label));
      else if (done && proposal.longer) editor.report(`« ${room.entities.find(item => item.id === proposal.entity.parent)?.label ?? 'Le tapis'} » a été allongé de ${proposal.longer.toFixed(1).replace('.', ',')} m.`);
      return done;
    }
    try {
      const inserted = withPrefab(room, proposal);
      const known = new Set(room.entities.map(entity => entity.id));
      const named = withFreshLabels(room, inserted.entities.filter(entity => !known.has(entity.id)));
      // LIENS-11: chosen as soon as it is placed, like a single object: its settings and its links show.
      const asked = editor.linking;
      const done = editor.commit(inferParents({ ...inserted, entities: [...inserted.entities.filter(entity => known.has(entity.id)), ...named] }, named.map(entity => entity.id)));
      const lead = leadOf(named, inserted.links);
      if (done && lead && !asked) editor.choose(lead.id);
      return done;
    } catch (error) {
      editor.refuse(describeError(error));
      return false;
    }
  }

  /** « Poser la fin du niveau »: in the last room R-01 gets to; false without a plan or a free place. */
  function addEnd(): boolean {
    const room = editor.document;
    const place = room && placeEnd(room, createPiece(room, 'exit'), editor.grid);
    if (!room || !place) return false;
    const [end] = withFreshLabels(room, [place.entity]);
    if (!editor.commit({ ...room, entities: [...room.entities, end!] }, end!.id)) return false;
    editor.report(`« ${end!.label} » posée dans « ${place.room} », au plus loin du départ : glissez-la où vous voulez.`);
    return true;
  }

  /** What a press at this point takes of the start: R-01 (direct start), its start capsule, or nothing. */
  function startUnder(x: number, y: number): { capsule?: Entity } | undefined {
    const room = editor.document;
    if (!room) return undefined;
    const { origin, direction } = session().edit.ray(x, y);
    const cut = session().edit.cutaway;
    const capsule = startCapsule(room);
    // R-01 as the editor chooses it: the same box as its selection.
    const robot = robotObject(room);
    const shown = room.entities.filter(entity => !cut.has(entity.id) && !editor.isHidden(entity.id) && !editor.isZoneAway(entity.id));
    const picked = pickEntity({ entities: robot ? [...shown, robot] : shown }, origin as Vec3, direction as Vec3);
    if (!picked) return undefined;
    if (picked === robot) return {};
    if (capsule && picked.id === capsule.id) return { capsule };
    return undefined;
  }

  /** The floor point where the dragged start would go, and whether it can. */
  function startDrop(x: number, y: number, capsule: Entity | undefined): { to?: Vec3; valid: boolean } {
    const hit = hitAt(x, y, capsule?.id);
    if (!hit) return { valid: false };
    const to: Vec3 = [snap(hit.point[0], editor.grid), Number(hit.point[1].toFixed(3)), snap(hit.point[2], editor.grid)];
    return { to, valid: hit.normal[1] >= 0.5 };
  }

  (stage.parentElement ?? stage).addEventListener('pointerdown', event => {
    if (tool || startDrag || placing.on || !editor.editing || event.button !== 0 || event.shiftKey || !(event.target instanceof HTMLCanvasElement)) return;
    const under = startUnder(event.clientX, event.clientY);
    const gesture = under && editor.startGesture(event.clientX, event.clientY);
    if (!under || !gesture) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    event.target.focus();
    event.target.setPointerCapture(event.pointerId);
    startDrag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, moved: false, drag: gesture === 'drag', ...(under.capsule ? { capsule: under.capsule } : {}), valid: false };
  }, { capture: true, signal: controller.signal });
  (stage.parentElement ?? stage).addEventListener('pointermove', event => {
    if (!startDrag || event.pointerId !== startDrag.pointer) return;
    event.stopImmediatePropagation();
    if (!startDrag.drag) return;
    if (!startDrag.moved && Math.hypot(event.clientX - startDrag.x, event.clientY - startDrag.y) < 5) return;
    startDrag.moved = true;
    const drop = startDrop(event.clientX, event.clientY, startDrag.capsule);
    startDrag.to = drop.to;
    startDrag.valid = drop.valid;
    stage.querySelector('canvas')?.setAttribute('data-studio-tool', 'start-drag');
    const size = (startDrag.capsule ?? robotObject(editor.document!)!).size as Vec3;
    // It goes there at once in the view, like any other object dragged.
    editor.previewStart(drop.to && drop.valid ? [drop.to[0], drop.to[1] + size[1] / 2, drop.to[2]] : undefined);
    if (drop.to) session().edit.ghost({ position: [drop.to[0], drop.to[1] + size[1] / 2, drop.to[2]], size }, drop.valid);
    else session().edit.ghost();
  }, { capture: true, signal: controller.signal });
  const endStartDrag = (event: PointerEvent) => {
    if (!startDrag || event.pointerId !== startDrag.pointer) return;
    event.stopImmediatePropagation();
    const { moved, capsule, to, valid } = startDrag;
    startDrag = undefined;
    stage.querySelector('canvas')?.removeAttribute('data-studio-tool');
    session().edit.ghost();
    const room = editor.document;
    if (moved) editor.previewStart();
    if (!room || event.type === 'pointercancel') return;
    if (!moved) {
      // A click: R-01 (or the capsule it starts in) is chosen, its settings in the inspector.
      editor.selectRobot();
      return;
    }
    if (!to || !valid) {
      editor.refuse(capsule ? 'La capsule de départ se pose sur un sol.' : 'Le départ du robot se place sur une surface horizontale.');
      return;
    }
    if (capsule) {
      const position: Vec3 = [to[0], Math.round((to[1] + capsule.size[1] / 2) * 10000) / 10000, to[2]];
      if (editor.commit({ ...room, entities: room.entities.map(item => (item.id === capsule.id ? { ...item, position } : item)) }, capsule.id)) editor.report('Capsule de départ déplacée : R-01 part d’ici.');
    } else if (editor.commit({ ...room, spawn: to }, ROBOT_OBJECT)) editor.report('Départ du robot déplacé.');
  };
  (stage.parentElement ?? stage).addEventListener('pointerup', endStartDrag, { capture: true, signal: controller.signal });
  (stage.parentElement ?? stage).addEventListener('pointercancel', endStartDrag, { capture: true, signal: controller.signal });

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
        editor.refuse('Aucun objet récepteur sous le curseur (porte, voyant, porte logique…).');
        return;
      }
      const proposal = proposeLink(room, current.id, target.id);
      if ('reason' in proposal) editor.refuse(proposal.reason);
      else if (editor.commit({ ...room, links: [...room.links, proposal.link] }, current.id)) {
        editor.report(`Relié : « ${current.label} » → « ${target.label} » (entrée ${proposal.link.input}).`);
      }
      return;
    }
    const hit = hitAt(event.clientX, event.clientY, chosen === 'aim' ? current?.id : undefined);
    if (!hit) return;
    if (chosen === 'point') {
      if (current && hit.entity.id !== current.id) editor.refuse(`Ce point est sur « ${hit.entity.label} » : cliquez sur « ${current.label} ».`);
      else picked?.(hit.point, hit.entity);
    } else if (chosen === 'aim' && current) {
      editor.commit({ ...room, entities: room.entities.map(item => item.id === current.id ? (isProjector(item.model) ? aimProjector(item, hit.point) : aimEntity(item, hit.point)) : item) }, current.id);
    } else if (chosen === 'spawn') {
      if (hit.normal[1] < 0.5) {
        editor.refuse('Le départ du robot se place sur une surface horizontale.');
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

  /** Whether the face at this screen point is the floor of the room (a floor slab), not a table top. */
  function onRoomFloor(x: number, y: number) {
    const hit = hitAt(x, y);
    if (!hit || hit.normal[1] < 0.5) return false;
    const { entity } = hit;
    return entity.structure === 'floor' || (entity.size[0] >= 2 && entity.size[2] >= 2 && entity.size[1] <= 0.5);
  }

  /**
   * The screen point a catalogue click aims at (lot AF-1, docs/77): the face the camera looks at,
   * at the centre of the view. A floor element keeps the point a little below the centre (the
   * floor in front of the camera, as before); an element for walls or ceilings goes up the
   * screen from the centre to the first face that takes it, so a poster never lies on the floor.
   */
  /** How high a wall control sits over the ground below it, just in front of the wall. */
  function heightAbove(entity: Entity): number {
    const room = editor.document;
    const [px, py, pz] = entity.position;
    // What R-01 stands on: never the button already set just below (FINITION-6).
    const floors = room && { entities: room.entities.filter(item => item.solid && Math.min(item.size[0], item.size[2]) >= 0.35) };
    const ground = floors && surfaceHit(floors, [px, py, pz], [0, -1, 0], entity.id);
    return py - (ground?.point[1] ?? 0);
  }
  /** Whether a solid piece placed there would close in on the point R-01 starts from. */
  function onStart(entity: Entity) {
    const spawn = editor.document?.spawn;
    return spawn !== undefined && entity.solid && [0, 2].every(axis => Math.abs(entity.position[axis]! - spawn[axis]!) < entity.size[axis]! / 2 + 0.3)
      && Math.abs(entity.position[1] - entity.size[1] / 2 - spawn[1]) < 0.5;
  }
  function centre(choice: string): [number, number] {
    const rect = stage.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const mount = choice.startsWith('prefab:') ? 'floor' : pieceMount(choice);
    if (mount === 'floor' || choice === 'hanging-poster') {
      const y = rect.top + rect.height * 0.62;
      // FINITION-9: a wide piece (CLERK's counter) set there closed in on R-01's start: beside it instead.
      const clear = [0, 0.12, -0.12, 0.24, -0.24, 0.36, -0.36].map(side => x + side * rect.width).find((at, index) => {
        const proposal = propose(choice, at, y);
        if (!proposal || proposal.kind !== 'entity' || (index && !proposal.valid)) return !index;
        return !onStart(proposal.entity);
      });
      return [clear ?? x, y];
    }
    const middle = rect.top + rect.height / 2;
    const first = propose(choice, x, middle);
    // A mechanism that goes anywhere (switch, sensor) takes the face at the centre. A display
    // (text, paper, symbol) too, unless that face is the room's floor: then, like a wall
    // element, it goes up to the first upright face (greg, 2026-12-11: « pas par terre »).
    const display = first?.kind === 'entity' && first.entity.mechanism?.type === 'decal';
    const camera = first?.kind === 'entity' && first.entity.mechanism?.type === 'security-camera';
    // A control R-01's hand works goes on a wall, not on the door leaf that fills the middle (FINITION-6).
    const control = first?.kind === 'entity' && first.entity.mechanism?.type !== 'speaker' && handGesture(first.entity) !== undefined;
    // OUTILS-CTRL (greg 2026-12-31): a loudspeaker, a spot or a target lay on the floor as well.
    const upright = control || (first?.kind === 'entity' && !first.entity.backstage && UPRIGHT.has(first.entity.mechanism?.type ?? ''));
    const onDoor = (px: number, py: number) => hitAt(px, py)?.entity.mechanism?.type === 'door';
    if (mount === 'any' && !camera && !(upright && (onDoor(x, middle) || onRoomFloor(x, middle))) && (!display || (first.valid && !onRoomFloor(x, middle)))) return [x, middle];
    // How high it hangs once on its wall: where the catalogue draws it (a poster at 1.3 m, a loudspeaker at 1.6 m).
    const height = first?.kind === 'entity' && editor.document ? hangingHeight(createPiece(editor.document, choice)) : 0;
    let foot: [number, number] | undefined;
    // Finer steps: from afar, 24 px of screen can jump over the whole reach of R-01.
    for (let y = middle; y >= rect.top + 8; y -= foot ? 3 : 24) {
      const proposal = propose(choice, x, y);
      if (!proposal?.valid || (mount === 'any' && hitAt(x, y)!.normal[1] >= 0.5) || (upright && onDoor(x, y))) continue;
      // LIENS-8: the first wall point met is its foot; a control goes up to R-01's hands (docs/140).
      if (proposal.kind !== 'entity' || hitAt(x, y)!.normal[1] < -0.5) return [x, y];
      const up = heightAbove(proposal.entity);
      if (!control && !camera) {
        // The wall the author looks at takes it there; found further up, it hangs at its own height.
        if (y === middle || up >= height) return [x, y];
        foot = [x, y];
        continue;
      }
      // A camera goes as high as the wall lets it, up to where it watches from.
      if (camera) {
        if (up >= WATCH_HEIGHT) return [x, y];
        foot = [x, y];
        continue;
      }
      if (inHands(proposal.entity, up)) return [x, y];
      // The middle of the view already aims above R-01's hands: down the same wall to them (FINITION-6).
      if (!foot && up >= HAND_HEIGHT) {
        for (let down = y + 3; down < rect.bottom - 8; down += 3) {
          const lower = propose(choice, x, down);
          if (!lower?.valid || lower.kind !== 'entity' || lower.entity.parent !== proposal.entity.parent) break;
          if (inHands(lower.entity, heightAbove(lower.entity))) return [x, down];
        }
      }
      if (foot && up >= HAND_HEIGHT) break;
      foot ??= [x, y];
    }
    return foot ?? [x, middle];
  }

  /**
   * LIENS-14 (docs/140): a second click on the same tile aims at the button just set, and put the
   * new one on top of it. It goes beside, on the same support, next to the last one set.
   */
  function inRow(choice: string, proposal: Proposal): Proposal | undefined {
    const room = editor.document;
    if (!room || proposal.kind !== 'entity' || !proposal.entity.mechanism) return undefined;
    const small = (entity: Entity) => entity.mechanism !== undefined && Math.max(...entity.size) < 0.4;
    const under = room.entities.find(entity => entity.id === proposal.entity.parent);
    if (!under || !small(under) || !small(proposal.entity)) return undefined;
    const row = room.entities.filter(entity => small(entity) && entity.parent === under.parent
      && Math.hypot(...entity.position.map((value, k) => value - under.position[k]!)) < 1.5).reverse();
    for (const anchor of row) {
      const entity = placeBeside(room, createPiece(room, choice), anchor, editor.grid);
      if (entity) return { ...proposal, entity };
    }
    return undefined;
  }

  /** One machine of a line after another (docs/172): next on the belt of what is chosen, wherever the view looks. */
  function afterChosen(choice: string): Proposal | undefined {
    const room = editor.document;
    const chosen = editor.selection;
    if (!room || !chosen || choice.startsWith('prefab:')) return undefined;
    const line = astride(room, createPiece(room, choice), { entity: chosen }, editor.grid);
    return line && onLine(line);
  }

  /** The objects a proposal adds, or none when it cannot be made. */
  function added(proposal: Proposal): Entity[] {
    const room = editor.document;
    if (!room) return [];
    if (proposal.kind === 'entity') return [proposal.entity];
    try {
      const known = new Set(room.entities.map(entity => entity.id));
      return withPrefab(room, proposal).entities.filter(entity => !known.has(entity.id));
    } catch {
      return [];
    }
  }
  /**
   * LIENS-39 (docs/140): a click on a tile aims at the centre of the view, where the object placed
   * just before stands: the new one lay on the exit, the plate or the crate. A table or a shelf
   * still carries what is smaller than it.
   */
  function piledUp(proposal: Proposal): boolean {
    const room = editor.document;
    if (!room) return false;
    const [sx, sy, sz] = room.spawn;
    const start = robotObject(room);
    return added(proposal).some(entity => {
      if (covers(room, entity)) return true;
      // R-01 itself, where it starts.
      return start !== undefined && Math.abs(entity.position[1] - entity.size[1] / 2 - sy) < 0.3
        && Math.hypot(entity.position[0] - sx, entity.position[2] - sz) < Math.max(entity.size[0], entity.size[2]) / 2 + 0.2;
    });
  }
  /** The nearest free place around a screen point, on the same kind of face and never higher. */
  function beside(choice: string, first: Proposal, x: number, y: number): Proposal | undefined {
    const from = hitAt(x, y);
    const view = stage.getBoundingClientRect();
    // On a wall, first at the same height, however the wall runs across the screen (FINITION-6).
    const upright = from !== undefined && Math.abs(from.normal[1]) < 0.5;
    for (const [level, radius] of [...upright ? [40, 80, 120, 160].map(far => [true, far] as const) : [], ...[40, 80, 120, 160, 220, 280].map(far => [false, far] as const)]) {
      const steps = level ? 32 : 8;
      for (let step = 0; step < steps; step++) {
        const angle = step * 2 * Math.PI / steps;
        const [px, py] = [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
        if (px < view.left || px > view.right || py < view.top || py > view.bottom) continue;
        const hit = hitAt(px, py);
        if (!from || !hit || Math.abs(hit.normal[1] - from.normal[1]) > 0.1 || hit.point[1] > from.point[1] + 0.01) continue;
        // On a wall, the same one: not the door beside it, nor the wall of the next room.
        if (upright && (hit.entity.id !== from.entity.id || (level && from.point[1] - hit.point[1] > 0.1))) continue;
        const proposal = propose(choice, px, py);
        if (proposal?.valid && proposal.kind === first.kind && !piledUp(proposal)) return proposal;
      }
    }
    return undefined;
  }

  /** An object placed from a tile of « Outils » keeps the name read on it (FINITION-1). */
  const tileNamed = (choice: string, proposal: Proposal): Proposal => proposal.kind === 'entity'
    ? { ...proposal, entity: { ...proposal.entity, label: toolName(choice, proposal.entity.label) } } : proposal;

  /** A tile clicked, then its place clicked in the view (POSE-1, docs/250). */
  const placing = mountTilePlacing(stage, editor, session, {
    propose(choice, x, y, turn, named) {
      const found = proposeDrop(choice, x, y, turn);
      if (!found) return undefined;
      const proposal = named ? tileNamed(choice, found) : found;
      const entities = [...added(proposal), ...(proposal.kind === 'entity' && proposal.companion ? [proposal.companion] : [])];
      return {
        entities, valid: proposal.valid,
        turns: proposal.kind === 'prefab' ? 'quarter' : (proposal.onWall && proposal.valid) || proposal.onBelt ? 'none' : freelyTurnable(proposal.entity) ? 'free' : 'quarter',
        apply: () => apply(proposal),
      };
    },
    fixed: choice => !choice.startsWith('prefab:') && pieceMount(choice) === 'wall',
    showOnPlan(box, valid) { planShow?.(box, valid); },
  });

  return {
    centre,
    /** The tile's object follows the pointer until it is placed by a click; the same tile again lets it go. */
    pick(choice: string, label: string, fromTile = false) {
      if (tool) {
        tool = undefined;
        stage.querySelector('canvas')?.removeAttribute('data-studio-tool');
      }
      placing.start(choice, label, fromTile);
    },
    /** Lets go of the object that follows the pointer. */
    stopPlacing: () => placing.stop(),
    addEnd,
    /** Lot PV-3b: the rays of the plan that covers the view, or undefined to aim in 3D again. */
    aimFrom(ray: typeof planRay, showThere?: typeof planShow) { planRay = ray; planShow = showThere; },
    /** Updates the drop preview for the element being dragged; returns whether a drop is possible. */
    preview(choice: string, x: number, y: number) {
      if (!editor.editing) return false;
      const proposal = proposeDrop(choice, x, y);
      show(proposal);
      return proposal !== undefined;
    },
    drop(choice: string, x: number, y: number, fromTile = false) {
      if (!editor.editing) return false;
      session().edit.ghost();
      const proposal = proposeDrop(choice, x, y);
      return proposal ? apply(fromTile ? tileNamed(choice, proposal) : proposal) : false;
    },
    /**
     * Catalogue click: adds the element at the screen point, or at the nearest free place
     * around it (rings, 40 px and more) when that point is taken; the reason is told when none fits.
     */
    add(choice: string, x: number, y: number, fromTile = false) {
      if (!editor.editing) return false;
      session().edit.ghost();
      const put = (proposal: Proposal) => apply(fromTile ? tileNamed(choice, proposal) : proposal);
      const first = afterChosen(choice) ?? propose(choice, x, y);
      if (first?.kind === 'entity' && first.onBelt) return put(first);
      if (first?.valid) return put(inRow(choice, first) ?? (piledUp(first) ? beside(choice, first, x, y) : undefined) ?? first);
      // From afar the outside of the walls can fill the middle of the view: the far rings are finer
      // and go as far as those of `beside`, or a small floor in sight is missed (COMPLEXE-3).
      const view = stage.getBoundingClientRect();
      for (const radius of [40, 80, 120, 160, 220, 280]) {
        const steps = radius < 120 ? 8 : 24;
        for (let step = 0; step < steps; step++) {
          const angle = step * 2 * Math.PI / steps;
          const [px, py] = [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
          if (px < view.left || px > view.right || py < view.top || py > view.bottom) continue;
          const proposal = propose(choice, px, py);
          // Pushed away from a taken point, it never ends up on a door leaf, which would carry it off.
          if (proposal?.valid && hitAt(px, py)?.entity.mechanism?.type !== 'door') return put(proposal);
        }
      }
      return first ? put(first) : false;
    },
    clear() {
      if (editor.editing) session().edit.ghost();
    },
    /**
     * The entities a catalogue click at this screen point would add, without adding them (the
     * Resource Monitor's estimate, docs/51 § 13); undefined when nothing can go there.
     */
    candidate(choice: string, x: number, y: number): Entity[] | undefined {
      const room = editor.document;
      const proposal = editor.editing ? propose(choice, x, y) : undefined;
      if (!room || !proposal) return undefined;
      if (proposal.kind === 'entity') return [proposal.entity, ...proposal.companion ? [proposal.companion] : []];
      try {
        const inserted = withPrefab(room, proposal);
        return inserted.entities.filter(entity => !room.entities.some(item => item.id === entity.id));
      } catch {
        return undefined;
      }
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
      if (kind === 'aim' && !(isProjector(current?.model) || current?.mechanism?.type === 'projector' || (current?.mechanism?.type === 'light' && current.mechanism.kind === 'spot'))) {
        editor.report('Sélectionnez d’abord un spot ou un projecteur.');
        return false;
      }
      tool = kind;
      stage.querySelector('canvas')?.setAttribute('data-studio-tool', kind);
      editor.report(kind === 'aim' ? 'Cliquez le point à viser dans la vue (Échap pour annuler).' : 'Cliquez le sol où le robot doit démarrer (Échap pour annuler).');
      return true;
    },
    /** The next click in the view gives a point of the selection (where its particles come out, docs/175). */
    pickPoint(done: (point: Vec3, entity: Entity) => void) {
      tool = 'point';
      picked = done;
      stage.querySelector('canvas')?.setAttribute('data-studio-tool', 'point');
      editor.report('Cliquez sur l’objet, là où les particules sortent (Échap pour annuler).');
    },
    dispose() { placing.dispose(); controller.abort(); },
  };
}

