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
export function mountCapabilityHud(host: HTMLElement) {
  ensureCapabilitySprite(host.ownerDocument);
  const bar = document.createElement('div');
  bar.className = 'capability-hud';
  bar.dataset.capabilityHud = '';
  bar.setAttribute('role', 'list');
  bar.setAttribute('aria-label', 'Capacités du robot');
  bar.hidden = true;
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
    const empty = [...items.values()].every(entry => entry.item.hidden);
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
