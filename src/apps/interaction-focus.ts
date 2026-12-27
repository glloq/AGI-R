import type { Entity } from '../content/room';
import { controlKey } from '../core/keyboard';
import { affordanceKey, opensPanel, reading } from '../runtime/affordance';
import type { LaidBoard } from '../content/tables/kinds';
import { DEFAULT_SCORE_TITLE } from '../content/score-board';
import type { World } from '../runtime/world';
import type { WorldAction } from '../runtime/world-snapshot';
import type { Panel, PanelContext } from './focus-panels';

const FRAMING_KEY = 'agi-r-focus-framing';

export interface FocusOptions {
  readonly world: World;
  /** Queues an action for the next tick (same queue as the keyboard). */
  emit(action: WorldAction): void;
  /** Applies a terminal answer at once and logs it (see `applied` in the session). */
  answer(action: Extract<WorldAction, { type: 'answer' }>): ReturnType<World['apply']>;
  /** What E does on a control with a single action (switch, socket, exit…). */
  direct(entity: Entity): void;
  /** Driving stops while a panel is open; camera framing on the focused object (optional). */
  opened(): void;
  frame(entity: Entity | undefined): void;
  /** MJ-3 (greg answer 563): the world waits while a mini-game is played (unless the author keeps it running). */
  hold?(on: boolean): void;
  /** CIRCUIT-3: the player leaves a components table: what is on its board now. */
  board?(id: string, board: LaidBoard): void;
}

function framingPreference(value?: boolean) {
  try {
    if (value !== undefined) localStorage.setItem(FRAMING_KEY, value ? 'on' : 'off');
    return localStorage.getItem(FRAMING_KEY) === 'on';
  } catch {
    return value ?? false;
  }
}

/**
 * The focus host (docs/22): one panel at a time over the game view, for the entity E aimed at.
 * A control with a single action and nothing to read never opens a panel (E acts at once).
 * The panel is a non-modal dialog: the view stays visible and can be turned while a crank is set;
 * the simulation keeps running. It closes on Échap, E, Fermer, or when its target leaves reach.
 */
export function mountInteractionFocus(host: HTMLElement, canvas: HTMLCanvasElement, options: FocusOptions) {
  const { world } = options;
  let current: { entity: Entity; dialog: HTMLDialogElement; panel: Panel; key: string; held?: boolean; finish?: () => void } | undefined;
  /** Opening loads the panels chunk: a second E meanwhile cancels it. */
  let pending: { id: string } | undefined;
  let framing = framingPreference();

  function close(refocus = true) {
    pending = undefined;
    if (!current) return;
    const { dialog, held, finish } = current;
    current = undefined;
    if (held) options.hold?.(false);
    options.frame(undefined);
    finish?.();
    dialog.close();
    dialog.remove();
    canvas.dataset.focusPanel = '';
    if (refocus && canvas.isConnected) canvas.focus();
  }

  async function open(entity: Entity) {
    if (current?.entity.id === entity.id || pending?.id === entity.id) {
      close();
      return;
    }
    close(false);
    const ticket = { id: entity.id };
    const affordance = world.affordance(entity.id);
    const text = reading(entity);
    if (!affordance) return;
    // Lot Z-13 (greg's answer 660): a lit score board opens in large, readable.
    const rows = entity.screen?.show === 'scores' ? world.scoreBoardRows(entity) : undefined;
    if (rows) {
      pending = ticket;
      const { openScoreBoard } = await import('./score-board-window');
      if (pending !== ticket) return;
      pending = undefined;
      const window = openScoreBoard(host, entity.screen?.scores?.title ?? DEFAULT_SCORE_TITLE, rows, () => { if (current?.dialog === window.dialog) close(); });
      current = { entity, dialog: window.dialog, key: affordanceKey(affordance), held: false, panel: { element: window.dialog, update: () => undefined, focus: window.focus } };
      canvas.dataset.focusPanel = entity.id;
      options.opened();
      return;
    }
    if (affordance.kind === 'direct' && !text) {
      options.direct(entity);
      return;
    }
    pending = ticket;
    // A mini-game (lots E-7, MJ-1): its own 2D window in the middle of the screen, not a side panel.
    if (affordance.kind === 'answer' && (affordance.grid ?? affordance.circuit ?? affordance.table)) {
      let openMiniGameWindow, circuitGame, tableGame;
      try {
        ({ openMiniGameWindow, circuitGame, tableGame } = await import('./mini-game-modal'));
      } catch {
        if (pending === ticket) pending = undefined;
        return;
      }
      if (pending !== ticket) return;
      pending = undefined;
      const now = world.affordance(entity.id);
      const grid = now?.kind === 'answer' ? now.grid ?? now.circuit ?? now.table : undefined;
      if (now?.kind !== 'answer' || !grid) return;
      const window = openMiniGameWindow({
        session: world, id: entity.id, label: entity.label, title: now.prompt, settings: 'kind' in grid ? tableGame(grid, board => options.board?.(entity.id, board)) : 'level' in grid ? circuitGame(grid, board => options.board?.(entity.id, board)) : grid, solved: now.solved, host,
        win: () => options.answer({ type: 'answer', entity: entity.id, text: grid.answer }) === 'accepted',
        closed: () => { if (current?.dialog === window.dialog) close(); },
      });
      const held = !grid.live;
      current = { entity, dialog: window.dialog, key: affordanceKey(now), held, finish: window.close, panel: { element: window.dialog, update: () => undefined, focus: window.focus } };
      if (held) options.hold?.(true);
      canvas.dataset.focusPanel = entity.id;
      options.opened();
      return;
    }
    const { buildPanel } = await import('./focus-panels');
    if (pending !== ticket) return;
    pending = undefined;
    // Still within reach after loading?
    const now = world.affordance(entity.id);
    if (!now) return;
    const dialog = document.createElement('dialog');
    dialog.className = `focus-panel focus-${now.kind}`;
    dialog.setAttribute('aria-label', entity.label);
    dialog.dataset.focusEntity = entity.id;
    const heading = document.createElement('header');
    const title = document.createElement('h2');
    title.textContent = entity.label;
    const frameToggle = document.createElement('button');
    frameToggle.type = 'button';
    frameToggle.textContent = 'Cadrer';
    frameToggle.title = 'Rapprocher la caméra de l’objet (mémorisé dans ce navigateur)';
    frameToggle.setAttribute('aria-pressed', String(framing));
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.textContent = 'Fermer';
    closeButton.dataset.focusClose = '';
    closeButton.onclick = () => close();
    heading.append(title, frameToggle, closeButton);
    const context: PanelContext = {
      entity, world,
      emit: options.emit,
      answer: text => options.answer({ type: 'answer', entity: entity.id, text }),
      direct: () => {
        close();
        options.direct(entity);
      },
      refresh: () => current?.panel.frame?.(world),
    };
    const panel = buildPanel(now, text, context);
    dialog.append(heading, panel.element);
    frameToggle.onclick = () => {
      framing = framingPreference(!framing);
      frameToggle.setAttribute('aria-pressed', String(framing));
      options.frame(framing ? entity : undefined);
    };
    dialog.addEventListener('keydown', event => {
      const typing = event.target instanceof HTMLInputElement && event.target.type === 'text' || event.target instanceof HTMLTextAreaElement;
      if (event.key === 'Escape' || (!typing && controlKey(event) === 'e' && !event.ctrlKey && !event.metaKey)) {
        event.preventDefault();
        close();
      }
    });
    // A native dialog closed by the browser (form method=dialog…) leaves the same way.
    dialog.addEventListener('close', () => { if (current?.dialog === dialog) close(); });
    host.append(dialog);
    dialog.show();
    current = { entity, dialog, panel, key: affordanceKey(now) };
    canvas.dataset.focusPanel = entity.id;
    options.opened();
    if (framing) options.frame(entity);
    panel.frame?.(world);
    panel.focus();
  }

  // On a phone a touch beside the view closes it, and does nothing else (greg, 2026-12-22). On a PC
  // the 3D view stays free to turn while a crank is set; a mini-game (`held`) closes by its buttons.
  const beside = (event: PointerEvent) => {
    if (!current || current.held || !host.hasAttribute('data-touch')) return;
    const { dialog } = current;
    const box = dialog.getBoundingClientRect();
    const within = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (within || (event.target !== dialog && dialog.contains(event.target as Node))) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };
  host.addEventListener('pointerdown', beside, { capture: true });

  return {
    get entity() { return current?.entity; },
    get open() { return current !== undefined || !!pending; },
    /** E (or a click) on a target: opens its panel, acts at once, or closes the open panel. */
    activate: (entity: Entity) => void open(entity),
    close: () => close(),
    /** Loads the panels once the room is playable, so E and the next key never race the import; not in a room where nothing opens one. */
    preload: () => { if (world.room.entities.some(opensPanel)) void import('./focus-panels'); },
    /** At the render cadence: closes a panel whose target left reach, updates what changed. */
    refresh() {
      if (!current) return;
      const affordance = world.affordance(current.entity.id);
      if (!affordance) {
        close(false);
        return;
      }
      const key = affordanceKey(affordance);
      if (key !== current.key) {
        current.key = key;
        current.panel.update(affordance);
      }
      current.panel.frame?.(world);
    },
    result(action: WorldAction, result: unknown) {
      if (current && 'entity' in action && action.entity === current.entity.id) current.panel.result?.(action, result);
    },
    dispose() {
      host.removeEventListener('pointerdown', beside, { capture: true });
      close(false);
    },
  };
}
