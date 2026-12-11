import type { CapabilityId } from '../content/level-settings';
import { icon } from './icons';
import type { CommandPresence, Quality } from './player-settings';
import type { World } from '../runtime/world';

export type { CommandPresence, Quality } from './player-settings';

/**
 * The player's corner at the upper right of the view (lot HJ-2, greg 2026-12-11): the robot's
 * battery, then the gear of the game settings. The gear opens a small panel (quality in three
 * buttons, brightness, « Aide »), the battery a short detail; « Aide » lists only the commands R-01
 * has in this room. The Lab's other settings stay outside the view. Written on changes only.
 */

const brightnessKey = 'agi-r-brightness';
/** The player's brightness (exposure of the view, 0.6 to 1.8), kept by the browser; 1 by default. */
export function brightness(value?: number): number {
  if (value !== undefined) {
    try { localStorage.setItem(brightnessKey, String(value)); } catch { /* this page only */ }
    return value;
  }
  let kept = NaN;
  try { kept = Number(localStorage.getItem(brightnessKey) ?? NaN); } catch { /* storage refused */ }
  return Number.isFinite(kept) && kept >= 0.6 && kept <= 1.8 ? kept : 1;
}

export interface CornerSource {
  /** How a capability's command shows (`controlPresence`). */
  presence(id: CapabilityId): CommandPresence;
  /** More than one robot mode in this room. */
  readonly modes: boolean;
  /** The head can rise, turn and lean (not in the folded compact mode). */
  readonly neck: boolean;
  /** The world, for the battery detail. */
  readonly world: World;
}

export interface CornerActions {
  /** The quality the page uses now, and a new choice. */
  quality(choice?: Quality): Quality;
  /** The view's brightness changed. */
  brightness(value: number): void;
}

export function mountPlayerCorner(host: HTMLElement, source: () => CornerSource, actions: CornerActions) {
  const corner = Object.assign(document.createElement('div'), { className: 'player-corner' });
  corner.dataset.playerCorner = '';
  const button = (className: string, label: string) => {
    const element = Object.assign(document.createElement('button'), { type: 'button', className, tabIndex: -1 });
    element.setAttribute('aria-label', label);
    // The canvas keeps the keyboard: a click must not take the focus from it.
    element.addEventListener('pointerdown', event => event.preventDefault());
    return element;
  };
  // Battery: a gauge and its percent; hidden in a room without battery.
  const battery = button('player-battery', 'Batterie');
  battery.dataset.batteryButton = '';
  battery.hidden = true;
  const gauge = Object.assign(document.createElement('span'), { className: 'player-battery-gauge' });
  const fill = document.createElement('b');
  gauge.append(fill);
  const percent = document.createElement('span');
  battery.append(gauge, percent);
  const gear = button('player-gear has-icon', 'Réglages du jeu');
  gear.dataset.gameSettingsButton = '';
  gear.innerHTML = icon('settings');
  gear.title = 'Réglages du jeu : qualité, luminosité, aide';
  gear.setAttribute('aria-expanded', 'false');
  // The battery detail.
  const detail = Object.assign(document.createElement('div'), { className: 'player-pop player-battery-detail' });
  detail.dataset.batteryDetail = '';
  detail.hidden = true;
  // The settings panel (quality, brightness, help): built on the first click, its module loaded then (the game's start stays light).
  let panel: HTMLElement | undefined;
  let settings: Awaited<ReturnType<typeof loadSettings>> | undefined;
  const loadSettings = () => import('./player-settings').then(module => module.mountSettingsPanel(corner, source, actions, close));
  corner.append(battery, gear, detail);
  host.append(corner);
  const open = (pop: HTMLElement, opener: HTMLElement) => {
    const opening = pop.hidden;
    close();
    pop.hidden = !opening;
    opener.setAttribute('aria-expanded', String(opening));
    if (opening && pop === panel) settings?.show();
    if (pop === detail) writeDetail();
  };
  function close() {
    detail.hidden = true;
    if (panel) panel.hidden = true;
    gear.setAttribute('aria-expanded', 'false');
    battery.setAttribute('aria-expanded', 'false');
  }
  /** Opens a pop once the module of the panels is loaded (first click). */
  const later = (pop: () => HTMLElement, opener: HTMLElement) => {
    if (settings) return open(pop(), opener);
    void loadSettings().then(loaded => {
      if (!corner.isConnected) return loaded.dispose();
      settings ??= loaded;
      panel = settings.panel;
      open(pop(), opener);
    });
  };
  gear.onclick = () => later(() => panel!, gear);
  battery.onclick = () => later(() => detail, battery);
  // A click elsewhere closes the open panel.
  const outside = (event: PointerEvent) => {
    if (!corner.contains(event.target as Node)) close();
  };
  host.ownerDocument.addEventListener('pointerdown', outside);
  let shown = '';
  let detailShown = '';
  let shownValue = -1;
  /** The battery detail, while it is open; returns whether the page was written. */
  function writeDetail() {
    if (detail.hidden || !settings) {
      detailShown = '';
      return false;
    }
    const lines = settings.batteryLines(source().world);
    const text = `${shownValue}|${lines.join('|')}`;
    if (text === detailShown) return false;
    detailShown = text;
    detail.innerHTML = `<b>${shownValue} %</b><span class="player-battery-bar"><b style="width:${Math.max(0, shownValue)}%"></b></span>${lines.map(line => `<p>${line}</p>`).join('')}`;
    return true;
  }
  return {
    /**
     * The battery: its level (0 to 1), or undefined in a room without battery, whether R-01 is
     * charging, and the lines of its detail. Returns whether the page was written.
     */
    battery(level: number | undefined, charging: boolean) {
      const value = level === undefined ? -1 : Math.ceil(level * 100);
      const key = `${value}|${charging}`;
      let written = false;
      if (key !== shown) {
        shown = key;
        battery.hidden = value < 0;
        if (value >= 0) {
          battery.dataset.level = value <= 10 ? 'critical' : value <= 30 ? 'low' : 'ok';
          battery.dataset.charging = String(charging);
          fill.style.width = `${value}%`;
          percent.textContent = `${charging ? '⚡' : ''}${value} %`;
          battery.setAttribute('aria-label', `Batterie ${value} %${charging ? ', en charge' : ''}`);
          battery.title = `Batterie ${value} %${charging ? ' · en charge' : ''}`;
        } else close();
        written = true;
      }
      shownValue = value;
      return writeDetail() || written;
    },
    /** The panels open (tests, diagnostics). */
    describe() {
      return panel && !panel.hidden ? 'settings' : !detail.hidden ? 'battery' : 'closed';
    },
    close,
    dispose() {
      host.ownerDocument.removeEventListener('pointerdown', outside);
      corner.remove();
      settings?.dispose();
    },
  };
}
