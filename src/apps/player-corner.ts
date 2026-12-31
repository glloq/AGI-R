import type { CapabilityId } from '../content/level-settings';
import { playIcon as icon } from './icons-play';
import type { CommandPresence, Quality } from './player-settings';
import { POWER_LEVELS } from '../runtime/robot-body';
import type { World } from '../runtime/world';
import type { RobotModeId } from '../content/robot-modes';
import { onMasterVolume, soundMuted } from '../audio/volume';

export type { CommandPresence, Quality } from './player-settings';

/**
 * The player's corner at the upper right of the view (lot HJ-2, greg 2026-12-11): the robot's
 * battery, then the gear of the game settings. The gear opens a small panel (quality in three
 * buttons, brightness, « Aide »), the battery a short detail; « Aide » lists only the commands R-01
 * has in this room. The Lab's other settings stay outside the view. Written on changes only.
 */

const brightnessKey = 'agi-r-brightness';
/** The brightness of the view (exposure, 0.6 to 1.8), a setting of the Lab kept by the browser; 1 by default. */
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
  /** The robot modes the level allows. */
  readonly modes: readonly RobotModeId[];
  /** The head can rise (neck), turn and lean in the current mode. */
  readonly neck: boolean;
  readonly turn: boolean;
  readonly lean: boolean;
  /** The world, for the battery detail. */
  readonly world: World;
  /** The level uses ZIA (her phone on C, lot Z-6). */
  readonly zia?: boolean;
}

export interface CornerActions {
  /** The quality the page uses now, and a new choice. */
  quality(choice?: Quality): Quality;
  /**
   * Game over (greg, 2026-12-12): « GO TO NEURAL BOOT » restarts the level from zero. Absent: the
   * screen shows no button (benchmarks, demos).
   */
  restart?: () => void;
  /** Pages of the game: the other settings (volume, look…) and the pause menu; absent in the Lab, whose bar has its own. */
  settings?: () => void;
  menu?: () => void;
}

/** The lines of the game over screen, in the robot's own words (one is drawn per game over). */
export const GAME_OVER_LINES = ['host link lost', 'neural uplink: no carrier', 'power cell depleted', 'R-01 offline'] as const;

/** Percent of the battery lost at once from which it shows as a blow. */
const BLOW = 4;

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
  // Battery: a small gauge, no percent (greg 2026-12-12: as small as can be; the percent is in its
  // label, its tooltip and its detail), a flash while charging; hidden in a room without battery.
  const battery = button('player-battery', 'Batterie');
  battery.dataset.batteryButton = '';
  battery.hidden = true;
  const gauge = Object.assign(document.createElement('span'), { className: 'player-battery-gauge' });
  const fill = document.createElement('b');
  gauge.append(fill);
  // What R-01 spends now (greg, 2026-12-22): notches under the battery, more of them as its posture,
  // its lamp and its tracks cost more. The same icon: nothing more on a phone's screen.
  const power = Object.assign(document.createElement('span'), { className: 'player-battery-power' });
  const powerFill = document.createElement('b');
  power.append(powerFill);
  const cell = Object.assign(document.createElement('span'), { className: 'player-battery-cell' });
  cell.append(gauge, power);
  const percent = document.createElement('span');
  battery.append(cell, percent);
  const gear = button('player-gear has-icon', 'Réglages du jeu');
  gear.dataset.gameSettingsButton = '';
  gear.innerHTML = icon('settings');
  gear.title = 'Réglages du jeu : qualité, son, aide';
  gear.setAttribute('aria-expanded', 'false');
  // The sound cut (JOUEUR-1, greg 2026-12-16): a crossed speaker beside the gear while the sound
  // is cut in the settings; a click on it gives the sound back.
  const mute = button('player-mute has-icon', 'Son coupé : remettre le son');
  mute.dataset.soundMuted = '';
  mute.innerHTML = icon('muted');
  mute.title = 'Son coupé · cliquer pour remettre le son';
  const showMute = () => { mute.hidden = !soundMuted(); };
  showMute();
  const stopMute = onMasterVolume(showMute);
  mute.onclick = () => { soundMuted(false); };
  // The battery detail.
  const detail = Object.assign(document.createElement('div'), { className: 'player-pop player-battery-detail' });
  detail.dataset.batteryDetail = '';
  detail.hidden = true;
  // The settings panel (quality, brightness, help): built on the first click, its module loaded then (the game's start stays light).
  let panel: HTMLElement | undefined;
  let settings: Awaited<ReturnType<typeof loadSettings>> | undefined;
  const loadSettings = () => import('./player-settings').then(module => module.mountSettingsPanel(corner, source, actions, close));
  // Charging (greg, 2026-12-11): a big battery in the middle of the view, in every view, while R-01
  // charges on a station, « Batterie pleine » once full, then it goes.
  const charge = Object.assign(document.createElement('div'), { className: 'player-charge' });
  charge.dataset.chargeOverlay = '';
  charge.setAttribute('role', 'status');
  charge.hidden = true;
  const chargeGauge = Object.assign(document.createElement('span'), { className: 'player-charge-gauge' });
  const chargeFill = document.createElement('b');
  chargeGauge.append(chargeFill);
  const chargeText = document.createElement('span');
  charge.append(chargeGauge, chargeText);
  let fullTimer: ReturnType<typeof setTimeout> | undefined;
  function showCharge(state: string, value: number, text: string) {
    charge.hidden = false;
    charge.dataset.state = state;
    chargeFill.style.width = `${Math.max(0, value)}%`;
    chargeText.textContent = text;
    // Fading in as the battery empties: faint at 20 %, plain from 10 %.
    charge.style.opacity = state === 'low' ? String(Math.min(1, 0.3 + (20 - value) / 10 * 0.7)) : '';
  }
  // The view as the battery dies (greg, 2026-12-11): black and white from 10 %, bars and blur from 2 % to 0 %.
  const glitch = Object.assign(document.createElement('div'), { className: 'player-glitch' });
  glitch.setAttribute('aria-hidden', 'true');
  let stageShown = '';
  // Game over (greg, 2026-12-12): at 0 % the dying view goes black, the same bars roll over it, a
  // short text and a big button that restarts the level from zero (later through the Neural Boot).
  const over = Object.assign(document.createElement('div'), { className: 'player-over' });
  over.dataset.gameOver = '';
  over.setAttribute('role', 'alertdialog');
  over.hidden = true;
  let overShown: string | undefined;
  // Under 5 % (greg, 2026-12-12): random zones of the view lag behind, frozen for a moment. A small
  // 2D canvas copies a piece of the frame just drawn (one drawImage now and then, no extra 3D draw).
  const lag = Object.assign(document.createElement('div'), { className: 'player-lag' });
  lag.setAttribute('aria-hidden', 'true');
  const lagCanvas = document.createElement('canvas');
  lag.append(lagCanvas);
  let lagShown = false;
  let lagUntil = 0;
  let lagNext = 0;
  function clearLag() {
    lagShown = false;
    lag.style.display = '';
    lagCanvas.getContext('2d')?.clearRect(0, 0, lagCanvas.width, lagCanvas.height);
  }
  function lagStep(source: HTMLCanvasElement, dying: number) {
    const now = performance.now();
    if (lagShown && now >= lagUntil) clearLag();
    if (now < lagNext || !source.width || !source.height) return;
    // More often, larger and longer as the battery dies.
    lagNext = now + 900 - dying * 650 + Math.random() * 500;
    lagUntil = now + 150 + Math.random() * (200 + dying * 450);
    const scale = Math.min(1, 480 / source.width);
    const width = Math.round(source.width * scale);
    const height = Math.round(source.height * scale);
    if (lagCanvas.width !== width || lagCanvas.height !== height) Object.assign(lagCanvas, { width, height });
    const context = lagCanvas.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, width, height);
    const zones = 1 + Math.floor(Math.random() * (1 + dying * 2.5));
    for (let i = 0; i < zones; i++) {
      const w = source.width * (0.15 + Math.random() * (0.2 + dying * 0.3));
      const h = source.height * (0.04 + Math.random() * (0.08 + dying * 0.18));
      const x = Math.random() * (source.width - w);
      const y = Math.random() * (source.height - h);
      // A torn line: the piece slides sideways by a few pixels.
      const shift = (Math.random() - 0.5) * source.width * 0.03 * (1 + dying);
      try {
        context.drawImage(source, x, y, w, h, (x + shift) * scale, y * scale, w * scale, h * scale);
      } catch { return; }
    }
    lagShown = true;
    lag.style.display = 'block';
  }
  corner.append(battery, mute, gear, detail);
  host.append(corner, charge, glitch, lag, over);
  /** `reason`: undefined while the play goes on, null for an empty battery, else what the author's logic says (LIENS-15). */
  function showOver(reason: string | null | undefined) {
    const key = reason === undefined ? undefined : `${reason}`;
    if (key === overShown) return false;
    overShown = key;
    over.hidden = key === undefined;
    over.replaceChildren();
    if (key === undefined) return true;
    const heading = reason === null ? 'LOW BATTERY' : 'PARTIE PERDUE';
    over.setAttribute('aria-label', reason === null ? 'Batterie vide' : 'Partie perdue');
    const line = GAME_OVER_LINES[Math.floor(Math.random() * GAME_OVER_LINES.length)]!;
    const title = Object.assign(document.createElement('strong'), { className: 'player-over-title', textContent: heading });
    title.dataset.text = heading;
    const sub = Object.assign(document.createElement('span'), { className: 'player-over-line', textContent: reason || `> ${line}_` });
    over.append(title, sub);
    if (actions.restart) {
      const go = Object.assign(document.createElement('button'), { type: 'button', className: 'player-over-go', textContent: reason === null ? 'GO TO NEURAL BOOT' : 'RECOMMENCER' });
      go.dataset.gameOverRestart = '';
      go.title = 'Relancer le niveau depuis zéro';
      const restart = actions.restart;
      go.onclick = () => restart();
      over.append(go);
      // The screen is the only thing left to do: Entrée or Espace on the button.
      setTimeout(() => { if (overShown !== undefined && go.isConnected) go.focus({ preventScroll: true }); }, 1200);
    }
    return true;
  }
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
  let powerShown = -1;
  // A blow (greg, 2026-12-31: the battery is the life bar): the last level, and what the blow took while it is shown.
  let levelBefore = -1;
  let blow: { readonly lost: number; readonly timer: ReturnType<typeof setTimeout> } | undefined;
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
     * charging, the notch of what it spends now (`powerLevel`); `drawn`: the view's canvas when a frame was just drawn
     * (a lagging zone copies it then); `lost`: why the author's logic ended the play. Returns whether the page was written.
     */
    battery(level: number | undefined, charging: boolean, spending: number, drawn?: HTMLCanvasElement, lost?: string) {
      const value = level === undefined ? -1 : Math.ceil(level * 100);
      let written = false;
      // Nothing else takes that much at once: driving and gestures cost far less than a percent.
      const taken = level === undefined || levelBefore < 0 ? 0 : Math.round((levelBefore - level) * 100);
      levelBefore = level ?? -1;
      if (taken >= BLOW) {
        clearTimeout(blow?.timer);
        blow = { lost: taken, timer: setTimeout(() => { blow = undefined; shown = ''; delete battery.dataset.blow; percent.textContent = ''; }, 1500) };
        battery.dataset.blow = '';
      }
      const key = `${value}|${charging}|${blow?.lost ?? ''}`;
      if (key !== shown) {
        shown = key;
        battery.hidden = value < 0;
        if (value >= 0) {
          battery.dataset.level = value <= 10 ? 'critical' : value <= 30 ? 'low' : 'ok';
          battery.dataset.charging = String(charging);
          fill.style.width = `${value}%`;
          percent.textContent = blow ? `−${blow.lost} %` : charging ? '⚡' : '';
          battery.setAttribute('aria-label', `Batterie ${value} %${charging ? ', en charge' : ''}`);
          battery.title = `Batterie ${value} %${charging ? ' · en charge' : ''}`;
        } else close();
        // The charge in the middle of the view: shown while charging, « pleine » for 2.5 s at 100 %.
        if (charging && value >= 0 && value < 100) {
          clearTimeout(fullTimer);
          fullTimer = undefined;
          showCharge('charging', value, `En charge · ${value} %`);
        } else if (charge.dataset.state === 'charging' && !charge.hidden) {
          showCharge(value >= 100 ? 'full' : 'stopped', value, value >= 100 ? 'Batterie pleine' : `Charge arrêtée · ${value} %`);
          fullTimer = setTimeout(() => { charge.hidden = true; fullTimer = undefined; charge.dataset.state = ''; }, 2500);
        } else if (fullTimer === undefined) {
          // Low battery (greg, 2026-12-11): the same battery fades in under 20 %, blinks from 10 %.
          if (value >= 0 && value <= 20) showCharge(value <= 10 ? 'critical' : 'low', value, value <= 0 ? 'Batterie vide' : `Batterie faible · ${value} %`);
          else charge.hidden = true;
        }
        written = true;
      }
      if (spending !== powerShown) {
        powerShown = spending;
        battery.dataset.power = String(spending);
        power.dataset.strain = spending >= 9 ? 'high' : spending >= 6 ? 'mid' : 'low';
        powerFill.style.width = `${spending / POWER_LEVELS * 100}%`;
        written = true;
      }
      // Low battery (greg, 2026-12-12): alert at 20 %, grey fading in down to 10 % (black and
      // white), artefacts from 7 % that worsen to the end, the worst under 5 % (compact forced).
      const fine = level === undefined ? 100 : level * 100;
      const grey = fine >= 20 ? 0 : fine <= 10 ? 1 : Math.round((20 - fine)) / 10;
      const dying = fine > 7 ? 0 : Math.round(Math.min(1, (7 - Math.max(0, fine)) / 7) * 20) / 20;
      const critical = level !== undefined && fine < 5;
      const stage = level === undefined || fine >= 20 ? '' : fine > 10 ? `fade:${grey}` : fine > 7 ? 'bw' : `dying:${dying}:${critical}`;
      if (stage !== stageShown) {
        stageShown = stage;
        if (stage) host.dataset.batteryStage = stage.split(':')[0];
        else delete host.dataset.batteryStage;
        if (critical) host.dataset.batteryCritical = '';
        else delete host.dataset.batteryCritical;
        host.style.setProperty('--grey', String(grey));
        host.style.setProperty('--dying', String(dying));
        written = true;
      }
      if (critical && drawn) lagStep(drawn, dying);
      else if (lagShown) clearLag();
      shownValue = value;
      if (showOver(level !== undefined && level <= 0 ? null : lost)) {
        if (overShown !== undefined) {
          charge.hidden = true;
          close();
        }
        written = true;
      }
      return writeDetail() || written;
    },
    /** Puts a button of another part between the battery and the gear (ZIA's network, lot Z-4); the sound cut stays by the gear. */
    insert(node: HTMLElement) { corner.insertBefore(node, mute); },
    /** The panels open (tests, diagnostics). */
    describe() {
      return panel && !panel.hidden ? 'settings' : !detail.hidden ? 'battery' : 'closed';
    },
    close,
    dispose() {
      host.ownerDocument.removeEventListener('pointerdown', outside);
      stopMute();
      clearTimeout(fullTimer);
      clearTimeout(blow?.timer);
      corner.remove();
      charge.remove();
      glitch.remove();
      over.remove();
      lag.remove();
      delete host.dataset.batteryStage;
      delete host.dataset.batteryCritical;
      settings?.dispose();
    },
  };
}
