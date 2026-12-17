import { capabilityCatalog } from '../content/capability-catalog';
import { capabilityHudStateLabels, type CapabilityHudState, type CapabilityId, type CapabilityStatus } from '../content/level-settings';
import type { CapabilityChange } from '../runtime/capabilities';
import { capabilityGlyph, ensureCapabilitySprite } from './capability-sprite';

/** Why a capability that is not ready cannot be used, as the tooltip says it. */
const statusNotes: Readonly<Partial<Record<CapabilityStatus, string>>> = {
  off: 'Interdite dans cette salle', suspended: 'Coupée pour le moment', locked: 'Module à installer (disquette)', faulty: 'En panne',
};

/**
 * Capability HUD (ADR 0087): a discreet bar of icons at the upper left of the view, one per
 * capability the player knows, coloured by state (CSS: `data-state`), a padlock over a module
 * not installed. Hovering an icon shows its name, state and keys. HTML over the canvas, glyphs
 * from the shared sprite; written only when a state changes (`set`), never per frame.
 */
export interface CapabilityHudActions {
  /** A tap on the lamp: switches it on or off (as F). */
  readonly lamp?: () => void;
  /** A tap on the button next to it: the boost on or off (as L, HJ-1). */
  readonly lampPower?: () => void;
  /** The motor's boost icon pressed (true) or let go (false): as Maj held (lot ROBOT, answer 853). */
  readonly boost?: (held: boolean) => void;
}

export function mountCapabilityHud(host: HTMLElement, actions: CapabilityHudActions = {}) {
  ensureCapabilitySprite(host.ownerDocument);
  const bar = document.createElement('div');
  bar.className = 'capability-hud';
  bar.dataset.capabilityHud = '';
  bar.setAttribute('role', 'list');
  bar.setAttribute('aria-label', 'Capacités du robot');
  bar.hidden = true;
  // The lamp's boost (HJ-1): a button right after the lamp that shows its range and, under it, the heat of the boost.
  const power = Object.assign(document.createElement('button'), { type: 'button', className: 'capability capability-power', tabIndex: -1 });
  power.dataset.lampPowerButton = '';
  const powerText = document.createElement('span');
  const heat = Object.assign(document.createElement('i'), { className: 'capability-heat' });
  const heatFill = document.createElement('b');
  heat.append(heatFill);
  power.append(powerText, heat);
  let powerShown = '';
  const items = new Map<CapabilityId, { item: HTMLElement; state: HTMLElement; note: HTMLElement; shown?: string }>();
  for (const descriptor of capabilityCatalog) {
    const item = document.createElement('div');
    item.className = 'capability';
    item.dataset.capability = descriptor.id;
    item.setAttribute('role', 'listitem');
    item.hidden = true;
    const tip = document.createElement('span');
    tip.className = 'capability-tip';
    tip.setAttribute('role', 'tooltip');
    tip.id = `capability-tip-${descriptor.id}`;
    const name = Object.assign(document.createElement('b'), { textContent: descriptor.label });
    const state = Object.assign(document.createElement('span'), { className: 'capability-tip-state' });
    const note = Object.assign(document.createElement('span'), { className: 'capability-tip-note' });
    const keys = Object.assign(document.createElement('span'), { className: 'capability-tip-keys', textContent: `Touche : ${descriptor.keys}` });
    tip.append(name, state, note, keys);
    item.setAttribute('aria-describedby', tip.id);
    item.append(capabilityGlyph(descriptor.glyph, 'capability-glyph'), capabilityGlyph('lock', 'capability-lock', 14), tip);
    bar.append(item);
    items.set(descriptor.id, { item, state, note });
    if (descriptor.id === 'boost' && actions.boost) {
      // Held by touch (a phone has no Maj): the boost lasts while the finger stays on it.
      item.classList.add('capability-tappable');
      item.dataset.boostButton = '';
      const release = () => actions.boost!(false);
      item.addEventListener('pointerdown', event => {
        event.preventDefault();
        item.setPointerCapture?.(event.pointerId);
        actions.boost!(true);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) item.addEventListener(type, release);
    }
    if (descriptor.id === 'lamp') {
      // Playable by touch (greg, 2026-12-10): the lamp switches on a tap, its power on the button next to it.
      if (actions.lamp) {
        item.classList.add('capability-tappable');
        item.addEventListener('pointerdown', event => event.preventDefault());
        item.addEventListener('click', () => actions.lamp!());
      }
      if (actions.lampPower) {
        power.hidden = true;
        power.addEventListener('pointerdown', event => event.preventDefault());
        power.addEventListener('click', () => actions.lampPower!());
        bar.append(power);
      }
    }
  }
  host.append(bar);
  host.dataset.capabilityBar = '';

  function set(change: CapabilityChange) {
    const entry = items.get(change.id);
    if (!entry) return false;
    const key = `${change.state}|${change.status}`;
    if (entry.shown === key) return false;
    entry.shown = key;
    const hidden = change.state === 'hidden';
    entry.item.hidden = hidden;
    entry.item.dataset.state = change.state;
    const label = capabilityHudStateLabels[change.state];
    const note = statusNotes[change.status] ?? '';
    entry.state.textContent = label;
    entry.note.textContent = note && note.toLowerCase() !== label.toLowerCase() ? note : '';
    entry.note.hidden = !entry.note.textContent;
    const descriptor = capabilityCatalog.find(item => item.id === change.id)!;
    entry.item.setAttribute('aria-label', `${descriptor.label} : ${label.toLowerCase()}`);
    return true;
  }

  function refreshBar() {
    const empty = [...items.values()].every(entry => entry.item.hidden) && power.hidden;
    if (bar.hidden !== empty) bar.hidden = empty;
  }

  return {
    /** One capability changed; returns whether the page was written. */
    set(change: CapabilityChange) {
      const written = set(change);
      if (written) refreshBar();
      return written;
    },
    /** Every capability at once (room entry, restore). */
    update(views: readonly CapabilityChange[]) {
      let written = false;
      for (const view of views) written = set(view) || written;
      if (written) refreshBar();
      return written;
    },
    /**
     * The lamp's boost (HJ-1): `boost` on or not, its range (m), the heat of the boost (0 to 1),
     * whether the lamp overheated, and whether the lamp can be used; the heat is written by steps
     * of 5 %. Returns whether the page was written.
     */
    lampPower(state: { boost: boolean; range: number; heat: number; overheated: boolean; usable: boolean }) {
      const hidden = !actions.lampPower || !state.usable;
      const look = state.overheated ? 'overheat' : state.boost ? 'boost' : 'normal';
      const level = Math.round(Math.max(0, Math.min(1, state.heat)) * 20) * 5;
      const key = `${hidden}|${look}|${state.range}|${level}`;
      if (key === powerShown) return false;
      powerShown = key;
      power.hidden = hidden;
      refreshBar();
      power.dataset.lamp = look;
      powerText.textContent = state.overheated ? 'CHAUD' : state.boost ? `${state.range} m ↑` : `${state.range} m`;
      // In boost, what is left of the 10 s; otherwise, the heat still to cool.
      heatFill.style.width = `${state.boost ? 100 - level : level}%`;
      heat.hidden = !state.boost && level === 0;
      const name = state.overheated ? 'Lampe en surchauffe : elle refroidit avant de se rallumer'
        : state.boost ? `Boost de la lampe (${state.range} m), 10 s au plus` : `Lampe normale (${state.range} m) · boost 8 m`;
      power.setAttribute('aria-label', `${name}. Touche : L`);
      power.title = `${name} · L`;
      return true;
    },
    /** Visible states, as `id:state` (browser tests, diagnostics). */
    describe() {
      return [...items].filter(([, entry]) => !entry.item.hidden).map(([id, entry]) => `${id}:${entry.item.dataset.state as CapabilityHudState}`).join(' ');
    },
    dispose() {
      bar.remove();
      delete host.dataset.capabilityBar;
    },
  };
}
