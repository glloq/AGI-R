import './tile-placing.css';
import { icon } from './icons';
import type { Entity } from '../content/room';
import type { mountSandboxEditor } from './sandbox-editor';
import type { startSession } from './session';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Session = ReturnType<typeof startSession>;
type Vec3 = [number, number, number];
type Box = { position: Vec3; size: Vec3 };

/** What a click at a point of the view would place. */
export interface Placeable {
  readonly entities: readonly Entity[];
  readonly valid: boolean;
  /** How the wheel turns it there: by the « Rotation » step, by quarters, or not (a wall or a belt says how). */
  readonly turns: 'free' | 'quarter' | 'none';
  /** Places it; false when refused (the editor says why). */
  apply(): boolean;
}

interface Aim {
  propose(choice: string, x: number, y: number, turn: number, named: boolean): Placeable | undefined;
  /** An element for walls only: it never turns, the wheel stays the zoom. */
  fixed(choice: string): boolean;
  showOnPlan(box: Box | undefined, valid: boolean): void;
}

/** A press that moves further (px) turns or slides the view instead of placing. */
const CLICK = 5;
/** The second click of a double click, at the same point, places nothing more. */
const TWICE = 400;
/** Wheel travel of one notch: a touchpad sends many small moves. */
const NOTCH = 50;
/** The tiles that hand an object to the pointer. */
const TILES = ['catalogItem', 'equipmentModel', 'equipmentPoster', 'routeDecor'] as const;

/**
 * The next angle of the object held, in [0, 360): one step on, or the next whole quarter turn
 * (Maj, or an object that turns by quarters only).
 */
export function turnedOn(turn: number, way: 1 | -1, step: number, quarter: boolean): number {
  const size = quarter ? 90 : step;
  // From an angle off its steps (30° brought to a quarter turn), to the next one on that side.
  const next = (way > 0 ? Math.floor(turn / size + 1e-6) + 1 : Math.ceil(turn / size - 1e-6) - 1) * size;
  return ((next % 360) + 360) % 360;
}

/** The box round all the objects to place. */
export function boxAround(entities: readonly Pick<Entity, 'position' | 'size'>[]): Box | undefined {
  if (!entities.length) return undefined;
  const side = (axis: number, way: 1 | -1) => way * Math.max(...entities.map(entity => way * entity.position[axis]! + entity.size[axis]! / 2));
  const [low, high] = [[0, 1, 2].map(axis => side(axis, -1)), [0, 1, 2].map(axis => side(axis, 1))];
  return { position: low.map((value, axis) => (value + high[axis]!) / 2) as Vec3, size: low.map((value, axis) => high[axis]! - value) as Vec3 };
}

/**
 * POSE-1 (docs/250, greg 2027-01-01): a tile clicked in « Catalogue » or « Outils » hands its object
 * to the pointer. It is drawn where it would go, the wheel turns it, a click places it, as many
 * times as wanted; Échap, the same tile again or another list lets it go. A drag still moves the
 * camera. The level changes only at the click: the object shown belongs to the view alone.
 */
export function mountTilePlacing(stage: HTMLElement, editor: Editor, session: () => Session, aim: Aim) {
  const shell = stage.closest<HTMLElement>('[data-studio]') ?? document.body;
  const controller = new AbortController();
  const { signal } = controller;
  let held: { choice: string; named: boolean; turn: number } | undefined;
  /** Where the pointer last was over the view, and what would go there. */
  let over: { x: number; y: number } | undefined;
  let last: Placeable | undefined;
  let press: { pointer: number; x: number; y: number } | undefined;
  let placed: { x: number; y: number; time: number } | undefined;
  let travel = 0;
  /** The objects drawn by the view for the preview, in the session they were drawn in. */
  let drawn: { in: Session; look: string; at: Vec3[] } | undefined;

  const bar = document.createElement('div');
  bar.className = 'placing-bar';
  bar.dataset.placingBar = '';
  bar.dataset.editOnly = '';
  bar.hidden = true;
  bar.setAttribute('role', 'status');
  const name = document.createElement('strong');
  const how = document.createElement('span');
  const button = (text: string, picture: string, title: string, go: () => void) => {
    const made = document.createElement('button');
    made.type = 'button';
    made.title = title;
    made.innerHTML = picture;
    made.classList.toggle('has-icon', !!picture);
    made.append(text);
    made.onclick = go;
    return made;
  };
  const turnButton = button('Tourner', icon('rotate'), 'Un quart de tour (à la souris : la molette)', () => turnBy(1, true));
  turnButton.dataset.placingTurn = '';
  const stopButton = button('Terminer', '', 'Ne plus rien poser (Échap)', () => stop());
  stopButton.dataset.placingStop = '';
  bar.append(name, how, turnButton, stopButton);
  bar.addEventListener('pointerdown', event => event.stopPropagation());
  stage.append(bar);

  const onView = (target: EventTarget | null): target is HTMLCanvasElement => target instanceof HTMLCanvasElement && stage.contains(target) && target.matches('[data-robot-model], [data-build-plan-canvas]');
  const ghostId = (index: number) => `placing:${index}`;

  function erase() {
    if (drawn && drawn.in === session() && editor.editing) for (const index of drawn.at.keys()) drawn.in.edit.remove(ghostId(index));
    drawn = undefined;
    last = undefined;
    if (editor.editing) session().edit.ghost();
    aim.showOnPlan(undefined, true);
  }

  /** Draws the objects themselves: built once per look (turn, support), then only moved. */
  function draw(found: Placeable) {
    const now = session();
    const { edit } = now;
    const look = JSON.stringify(found.entities.map(({ position: _position, id: _id, parent: _parent, ...rest }) => { void _position; void _id; void _parent; return rest; }));
    if (drawn?.in !== now || drawn.look !== look) {
      if (drawn?.in === now) for (const index of drawn.at.keys()) edit.remove(ghostId(index));
      found.entities.forEach((entity, index) => edit.upsert({ ...entity, id: ghostId(index) }));
      drawn = { in: now, look, at: found.entities.map(entity => [...entity.position] as Vec3) };
    } else found.entities.forEach((entity, index) => edit.preview(ghostId(index), entity.position));
    const box = boxAround(found.entities);
    edit.ghost(box, found.valid);
    aim.showOnPlan(box, found.valid);
  }

  function update() {
    if (!held || !over) return;
    last = aim.propose(held.choice, over.x, over.y, held.turn, held.named);
    if (last) draw(last);
    else erase();
    tell();
  }

  const fixed = () => held !== undefined && (last ? last.turns === 'none' : aim.fixed(held.choice));

  function tell() {
    if (!held) return;
    const words = fixed() || !matchMedia('(hover: hover)').matches ? 'cliquez sa place' : `cliquez sa place, molette : tourner${held.turn ? ` (${held.turn}°)` : ''}`;
    if (how.textContent !== words) how.textContent = words;
    turnButton.hidden = fixed();
    stage.dataset.placingTurn = String(held.turn);
  }

  /** The tile whose object is held stays lit, its list drawn again or not. */
  function light() {
    for (const key of TILES) {
      const attribute = key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
      for (const tile of shell.querySelectorAll<HTMLElement>(`[data-${attribute}]`)) {
        if (held && tile.dataset[key] === held.choice) tile.setAttribute('aria-pressed', 'true');
        else tile.removeAttribute('aria-pressed');
      }
    }
  }
  const watch = new MutationObserver(() => light());
  /** Another tool, another family or another atelier was opened: the tile is no longer offered. */
  const gone = () => held !== undefined && ![...shell.querySelectorAll<HTMLElement>('[aria-pressed="true"]')].some(tile => TILES.some(key => tile.dataset[key] === held!.choice) && !tile.closest('[hidden]'));

  function turnBy(way: 1 | -1, quarter: boolean) {
    if (!held || fixed()) return;
    held.turn = turnedOn(held.turn, way, editor.turnStep, quarter || last?.turns === 'quarter');
    update();
    tell();
  }

  function start(choice: string, label: string, named: boolean) {
    const same = held?.choice === choice;
    stop();
    if (same) return;
    held = { choice, named, turn: 0 };
    over = undefined;
    stage.dataset.placing = choice;
    name.textContent = label;
    bar.hidden = false;
    tell();
    light();
    // On a phone, the view is under the list: it comes up with its bar.
    bar.scrollIntoView({ block: 'nearest' });
    const panel = shell.querySelector('[data-panel="left"]');
    if (panel) watch.observe(panel, { childList: true, subtree: true });
  }

  function stop() {
    if (!held) return;
    held = undefined;
    press = placed = undefined;
    travel = 0;
    watch.disconnect();
    erase();
    light();
    bar.hidden = true;
    delete stage.dataset.placing;
    delete stage.dataset.placingTurn;
  }

  function put(x: number, y: number) {
    if (!held) return;
    if (placed && performance.now() - placed.time < TWICE && Math.hypot(x - placed.x, y - placed.y) < CLICK) return;
    over = { x, y };
    const found = aim.propose(held.choice, x, y, held.turn, held.named);
    // The preview leaves the view first: the object placed is the level's own.
    erase();
    if (!found) return;
    // « Créer et relier » asks for one object: it is there.
    const one = editor.linking;
    if (!found.apply()) return update();
    placed = { x, y, time: performance.now() };
    over = undefined;
    // After this release, which the plan reads too.
    if (one) setTimeout(stop);
  }

  // On the window: the plan keeps its canvas's own gestures from the rest of the page.
  window.addEventListener('pointerdown', event => {
    if (!held) return;
    // A second finger pinches the view.
    press = press || event.button !== 0 || event.shiftKey || !onView(event.target) ? undefined : { pointer: event.pointerId, x: event.clientX, y: event.clientY };
  }, { capture: true, signal });
  window.addEventListener('pointermove', event => {
    if (!held || !onView(event.target) || event.buttons) return;
    if (gone()) return stop();
    over = { x: event.clientX, y: event.clientY };
    update();
  }, { capture: true, signal });
  window.addEventListener('pointerup', event => {
    const from = press;
    if (!held || !from || from.pointer !== event.pointerId) return;
    press = undefined;
    if (Math.hypot(event.clientX - from.x, event.clientY - from.y) <= CLICK) put(event.clientX, event.clientY);
  }, { capture: true, signal });
  window.addEventListener('pointercancel', () => { press = undefined; }, { capture: true, signal });
  // Off the view: nothing would be placed there.
  stage.addEventListener('pointerleave', () => {
    if (!held || press) return;
    over = undefined;
    erase();
  }, { signal });
  window.addEventListener('wheel', event => {
    // Ctrl (and a touchpad pinch, which says the same) keeps the zoom.
    if (!held || !onView(event.target) || event.ctrlKey || event.metaKey || fixed()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    // Maj makes some browsers scroll sideways.
    const moved = (event.deltaY || event.deltaX) * (event.deltaMode ? 33 : 1);
    travel = Math.sign(moved) === Math.sign(travel) ? travel + moved : moved;
    if (Math.abs(travel) < NOTCH) return;
    turnBy(travel > 0 ? 1 : -1, event.shiftKey);
    travel = 0;
  }, { capture: true, passive: false, signal });
  window.addEventListener('keydown', event => {
    if (!held || event.key !== 'Escape' || (event.target instanceof Element && event.target.closest('dialog[open]'))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    stop();
  }, { capture: true, signal });
  // Once the click has done its work in the panels.
  window.addEventListener('click', () => { if (held) setTimeout(() => { if (gone()) stop(); }); }, { capture: true, signal });

  return {
    get on() { return held !== undefined; },
    start,
    stop,
    dispose() {
      stop();
      controller.abort();
      bar.remove();
    },
  };
}
