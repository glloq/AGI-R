import { roomAt } from '../../content/floor-plan';
import { storeyCount, storeyElevation, storeyPlan } from '../../content/floor-plan-storeys';
import { markAt, planMarks, type PlanMark } from '../../content/plan-wiring';
import { noteColour, notesOf, noteTitle } from '../../content/author-notes';
import type { Room } from '../../content/room';
import { storeyOfView } from '../../content/storey-view';
import { viewAids } from '../view-aids-pref';
import type { mountSandboxEditor } from '../sandbox-editor';
import type { startSession } from '../session';
import { mountPlanPanel } from './plan-panel';
import { viewLease } from './view-lease';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Session = ReturnType<typeof startSession>;

/**
 * « Plan » of Construire (lot PV-3, docs/91; greg's answer 682): the plan of the level in place of
 * the 3D view, to lay out the objects on the ground without the 3D. A click chooses an object (Maj:
 * adds it), a drag slides it with what is linked under it (snapped to the grid, one undo step), the
 * keys of the view still work from the plan (R turns, arrows, Suppr, Ctrl+Z). The 3D view is lent
 * meanwhile, and stays the default (greg's answer 680); the choice is remembered.
 */

const PLAN_KEY = 'agi-r-build-plan';
/** Ateliers that show their own view: the plan of Construire stands aside. */
const ATELIERS = ['animate', 'automate', 'terminals', 'meshes', 'sounds'] as const;
const NO_GRAPH = { nodes: [], edges: [] } as const;

const loadPref = () => { try { return localStorage.getItem(PLAN_KEY) === 'on'; } catch { return false; } };

export function mountBuildPlan(stage: HTMLElement, editor: Editor, session: () => Session, onToggle: () => void) {
  const shell = stage.closest<HTMLElement>('[data-studio]');
  let on = loadPref();
  let marksOf: { room: Room; marks: PlanMark[] } | undefined;
  /** An object being dragged on the plan: where the press was, and how far it went. */
  let dragging: { from: readonly [number, number]; by: [number, number]; ok: boolean } | undefined;
  /** What is about to be placed from a tile (POSE-1, docs/250): its footprint under the pointer. */
  let posed: { x: number; z: number; width: number; depth: number; valid: boolean } | undefined;
  /** A tile's object follows the pointer: a press places it or slides the plan, it chooses nothing. */
  const placing = () => stage.dataset.placing !== undefined;
  const lease = viewLease();

  const marks = () => {
    const room = editor.document;
    if (!room) return [];
    if (marksOf?.room !== room) marksOf = { room, marks: planMarks(room, NO_GRAPH) };
    return marksOf.marks.filter(mark => !editor.isHiddenByAuthor(mark.id));
  };

  /** The notes of the authors on a storey (docs/234): those still to do, and the chosen one, as in the 3D view. */
  const notes = (storey: number) => {
    const whole = editor.document?.floorPlan;
    if (!whole) return [];
    const floors = Array.from({ length: storeyCount(whole) }, (_, index) => storeyElevation(whole, index));
    return notesOf(editor.document).filter(note => (note.id === editor.chosenNote || (!note.done && viewAids().notes)) && storeyOfView(floors, note.at[1]) === storey);
  };
  let scale = 1;
  const noteAt = (x: number, z: number, storey: number) => notes(storey).reverse().find(note => Math.hypot(note.at[0] - x, note.at[2] - z) * scale < 10);

  const plan = mountPlanPanel({
    plan: () => editor.document?.floorPlan,
    draw(ctx, storey, at, view) {
      const selected = new Set(editor.selectedIds);
      let shown = 0;
      for (const mark of marks()) {
        if (mark.storey !== storey) continue;
        shown++;
        const moving = dragging?.ok && selected.has(mark.id);
        const [x, z] = at(mark.x + (moving ? dragging!.by[0] : 0), mark.z + (moving ? dragging!.by[1] : 0));
        const w = Math.max(5, mark.width * view.scale);
        const d = Math.max(5, mark.depth * view.scale);
        ctx.save();
        ctx.translate(x, z);
        if (mark.angle) ctx.rotate(-mark.angle * Math.PI / 180);
        ctx.globalAlpha = moving ? 0.8 : 0.55;
        ctx.fillStyle = mark.color;
        ctx.fillRect(-w / 2, -d / 2, w, d);
        ctx.globalAlpha = 1;
        ctx.lineWidth = selected.has(mark.id) ? 3 : 1;
        ctx.strokeStyle = selected.has(mark.id) ? '#ffffff' : '#c9d4da99';
        ctx.strokeRect(-w / 2, -d / 2, w, d);
        // The front of the object (its -z side, as the robot's forward): a tick to see how it is turned.
        if (selected.has(mark.id)) {
          ctx.beginPath();
          ctx.moveTo(0, -d / 2);
          ctx.lineTo(0, -d / 2 - 7);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (posed) {
        const [x, z] = at(posed.x, posed.z);
        const [w, d] = [Math.max(5, posed.width * view.scale), Math.max(5, posed.depth * view.scale)];
        ctx.lineWidth = 2;
        ctx.strokeStyle = posed.valid ? '#4cd964' : '#ff4d4d';
        ctx.strokeRect(x - w / 2, z - d / 2, w, d);
      }
      scale = view.scale;
      const pins: Record<string, number[]> = {};
      for (const note of notes(storey)) {
        const [x, z] = at(note.at[0], note.at[2]);
        pins[note.id] = [x, z].map(Math.round);
        ctx.beginPath();
        ctx.arc(x, z, 7, 0, Math.PI * 2);
        ctx.fillStyle = noteColour(note.author);
        ctx.fill();
        ctx.lineWidth = note.id === editor.chosenNote ? 3 : 1.5;
        ctx.strokeStyle = note.id === editor.chosenNote ? '#ffffff' : '#0c151b';
        ctx.stroke();
      }
      const canvas = ctx.canvas as HTMLCanvasElement;
      canvas.dataset.planNotes = JSON.stringify(pins);
      canvas.dataset.planMarks = String(shown);
      canvas.dataset.planSelected = [...selected].join(' ');
      // How the main object is turned: its quarter turns (the box is stored turned) and the rest.
      const main = editor.document?.entities.find(item => item.id === editor.selectedIds[0]);
      canvas.dataset.planAngle = main ? `${main.yaw ?? 0}:${main.angle ?? 0}` : '';
      canvas.dataset.planSpots = JSON.stringify(Object.fromEntries(marks().filter(mark => mark.storey === storey).map(mark => [mark.id, at(mark.x, mark.z).map(Math.round)])));
    },
    grab(x, z, storey, event) {
      if (!editor.editing || placing()) return false;
      const note = noteAt(x, z, storey);
      if (note) {
        editor.chooseNote(note.id);
        plan.render();
        return true;
      }
      const mark = markAt(marks(), storey, x, z);
      // In the void: the plan slides (and a click without a drag empties the selection).
      if (!mark) return false;
      if (event.shiftKey || event.ctrlKey || event.metaKey) {
        editor.toggle(mark.id);
        dragging = undefined;
        return true;
      }
      if (!editor.selectedIds.includes(mark.id)) editor.select(mark.id);
      dragging = { from: [x, z], by: [0, 0], ok: true };
      return true;
    },
    move(x, z) {
      if (!dragging) return;
      // The first move asks whether the selection may move at all (the editor says why not).
      if (dragging.ok && dragging.by[0] === 0 && dragging.by[1] === 0 && !editor.movable) dragging.ok = false;
      dragging.by = [x - dragging.from[0], z - dragging.from[1]];
      plan.render();
    },
    drop(x, z, moved) {
      const held = dragging;
      dragging = undefined;
      if (held?.ok && moved && Number.isFinite(x) && Number.isFinite(z)) editor.slideSelection(x - held.from[0], z - held.from[1]);
      plan.render();
    },
    pick() {
      if (editor.editing && !placing()) editor.select(undefined);
    },
    tip(x, z, storey) {
      const note = noteAt(x, z, storey);
      return note ? noteTitle(note, 80) : markAt(marks(), storey, x, z)?.label;
    },
  }, 'build-plan');
  plan.canvas.dataset.buildPlanCanvas = '';
  plan.canvas.setAttribute('aria-label', 'Plan du niveau : un clic choisit un objet (Maj : en ajoute), glisser le déplace au sol, R le tourne, Suppr le retire ; glisser dans le vide déplace le plan, la molette zoome.');
  const help = document.createElement('div');
  help.className = 'build-plan-help';
  help.textContent = 'Glisser un objet : le déplacer · R : tourner · Suppr · Ctrl+Z · glisser le vide : le plan';
  plan.element.append(help);
  plan.element.hidden = true;
  stage.append(plan.element);

  const atelierOpen = () => ATELIERS.some(name => shell?.dataset[name] !== undefined);
  function sync() {
    const shown = on && editor.editing && !atelierOpen();
    shell?.toggleAttribute('data-build-plan', shown);
    plan.element.hidden = !shown;
    if (!shown) {
      dragging = undefined;
      lease.letGo();
      return;
    }
    lease.hold(session());
    plan.render();
  }
  /** The object chosen elsewhere (the tree, the inspector): the plan goes to it when it is out of sight. */
  let revealed: string | undefined;
  function follow() {
    const id = editor.selectedIds[0];
    if (id === revealed) return;
    revealed = id;
    const mark = id ? marks().find(item => item.id === id) : undefined;
    if (mark && !plan.element.hidden) plan.reveal(mark.x, mark.z, mark.storey);
  }
  const stopWatching = editor.onChange(() => { sync(); follow(); });
  // An atelier opened or closed, the editor entered or left: the shell's attributes say it.
  const watch = new MutationObserver(sync);
  if (shell) watch.observe(shell, { attributes: true, attributeFilter: ATELIERS.map(name => `data-${name}`).concat('data-mode') });

  return {
    get on() { return on; },
    get shown() { return !plan.element.hidden; },
    toggle() {
      on = !on;
      try { localStorage.setItem(PLAN_KEY, on ? 'on' : 'off'); } catch { /* Kept for this visit only. */ }
      sync();
      if (on) plan.fit();
      editor.report(on ? 'Plan : glisser un objet le déplace au sol, R le tourne ; la vue 3D est en pause. Le même bouton la rend.' : 'Vue 3D : le niveau tel qu’il est.');
      onToggle();
    },
    sync,
    /** Draws (or takes away) the footprint of what is about to be placed. */
    ghost(box: { position: readonly number[]; size: readonly number[] } | undefined, valid: boolean) {
      if (!box && !posed) return;
      posed = box && { x: box.position[0]!, z: box.position[2]!, width: box.size[0]!, depth: box.size[2]!, valid };
      if (!plan.element.hidden) plan.render();
    },
    /** « Étage seul »: the plan opens on the storey the 3D view shows. */
    showStorey(storey: number) { plan.storey = storey; },
    /**
     * Lot PV-3b: the ray of a page point while the plan is shown: straight down at the ground point
     * under it, from just under the ceiling of its room (the catalogue adds there, on a table too).
     */
    ray(clientX: number, clientY: number): { origin: [number, number, number]; direction: [number, number, number] } | undefined {
      const whole = editor.document?.floorPlan;
      if (plan.element.hidden || !whole) return undefined;
      const at = plan.groundAt(clientX, clientY);
      if (!at) return undefined;
      const storey = plan.storey;
      const shown = storeyCount(whole) > 1 ? storeyPlan(whole, storey) : whole;
      const room = roomAt(shown, at[0], at[1]);
      const top = storeyElevation(whole, storey) + (room?.elevation ?? 0) + (room?.height ?? whole.height) + (room?.raise ?? 0) - 0.05;
      return { origin: [at[0], top, at[1]], direction: [0, -1, 0] };
    },
    dispose() {
      stopWatching();
      watch.disconnect();
      lease.letGo();
      plan.dispose();
    },
  };
}
