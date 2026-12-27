import type { CapabilityId } from '../content/level-settings';
import { robotModeLabels, type RobotModeId } from '../content/robot-modes';
import { foundKeyboard, KEYBOARD_LABELS, keyboardChoice, keyCap, type KeyboardChoice, type KeyboardKind } from '../core/keyboard';
import { fingerDriven } from '../loading/phone';
import { icon } from './icons';
import { capsuleRecharges } from '../content/capsule';
import { batteryFactor } from '../runtime/robot-body';
import type { World } from '../runtime/world';
import { soundMuted } from '../audio/volume';
import { playIcon } from './icons-play';
import type { CornerActions, CornerSource } from './player-corner';

/**
 * The panel of the gear (lot HJ-2): the game's quality in three buttons, full screen, and
 * « Aide », the robot's commands in three short columns. Loaded on the first click on the gear.
 * The brightness is a setting of the Lab (greg, 2026-12-11), not of the player.
 */

/** How a command shows in the help: usable, greyed (known, not yet usable), or left out. */
export type CommandPresence = 'ready' | 'locked' | 'hidden';

interface Command { readonly label: string; readonly keys: readonly string[]; readonly also?: string; readonly needs?: CapabilityId; readonly when?: (source: HelpSource) => boolean }
type HelpSource = Omit<CornerSource, 'world'>;
const modeRow = (mode: RobotModeId, label: string, key: string): Command => ({ label, keys: [key], when: source => source.modes.length > 1 && source.modes.includes(mode) });

/** The robot's commands in three short columns (HJ-3 keys, by their AZERTY letters; `keyCap` writes the player's). */
const COMMANDS: readonly { readonly title: string; readonly rows: readonly Command[] }[] = [
  { title: 'Se déplacer', rows: [
    { label: 'Avancer, pivoter', keys: ['Z', 'Q', 'S', 'D'], also: 'flèches' },
    { label: 'Sauter', keys: ['Espace'], also: 'maintenu : plus haut', needs: 'jump' },
    modeRow('compact', 'Forme compacte', '1'), modeRow('tall', 'Forme tank', '2'), modeRow('humanoid', 'Forme humanoïde', '3'),
    { label: 'Regarder autour', keys: [], also: 'glisser' },
    { label: 'Distance de la vue', keys: [], also: 'molette' },
  ] },
  { title: 'Agir', rows: [
    { label: 'Interagir, ouvrir', keys: ['E'], also: 'bouton sur l’objet' },
    { label: 'Cible suivante', keys: ['Tab'] },
    { label: 'Sortir, ranger les bras', keys: ['R'], needs: 'gripper' },
    { label: 'Saisir, poser (bras sortis)', keys: ['G'], needs: 'gripper' },
    { label: 'Tourner l’objet tenu', keys: ['R', 'T'], needs: 'gripper' },
    { label: 'Lampe', keys: ['F'], also: 'clic droit', needs: 'lamp' },
    { label: 'Boost 8 m (10 s)', keys: ['F'], also: 'maintenu', needs: 'lamp' },
    { label: 'Boost moteur', keys: ['Maj'], also: 'maintenue', needs: 'boost' },
    { label: 'Tir laser (maintenu : viser)', keys: ['X'], also: 'clic en vue du robot', needs: 'laser' },
    { label: 'Téléphone', keys: ['C'], also: 'icône réseau', when: source => source.zia === true },
  ] },
  { title: 'Tête et vue', rows: [
    { label: 'Vue du robot', keys: ['A'] },
    { label: 'Monter, baisser la tête', keys: ['H', 'B'], when: source => source.neck },
    { label: 'Tourner la tête (5° par appui)', keys: ['V', 'N'], when: source => source.turn },
    { label: 'Zoom (vue du robot)', keys: ['+', '−'], also: 'molette, curseur', needs: 'zoom' },
    { label: 'Photo (vue du robot)', keys: ['E'], needs: 'camera' },
    { label: 'Projeter la photo', keys: ['P'], needs: 'projector' },
  ] },
];

/** The help's three columns, for this room: only what the level gives R-01 now (greg, 2026-12-11). */
export function commandColumns(source: HelpSource) {
  return COMMANDS.map(column => ({
    title: column.title,
    rows: column.rows.filter(row => (!row.needs || source.presence(row.needs) === 'ready') && (!row.when || row.when(source))),
  }));
}

export type Quality = 'eco' | 'normal' | 'fluid';
const QUALITIES: readonly { id: Quality; label: string; note: string }[] = [
  { id: 'eco', label: 'Éco', note: '20 i/s, allégé' }, { id: 'normal', label: 'Normal', note: '20 i/s' }, { id: 'fluid', label: 'Qualité', note: '30 i/s' },
];


const minutesText = (minutes: number) => (minutes >= 10 ? String(Math.round(minutes)) : minutes.toFixed(1).replace('.', ','));

/** What the battery detail says: what is left in lamp time, the boost, the capsule (HJ-2). */
export function batteryLines(world: World): string[] {
  const battery = world.room.battery;
  if (!battery) return [];
  const lines: string[] = [];
  const charge = world.body.charge ?? 0;
  // At the present posture (greg, 2026-12-22): the shape, the lamp, the arms and the thing held.
  const { posture } = world;
  const share = batteryFactor(battery, posture);
  if (battery.lampPerSecond * share > 0) {
    lines.push(`Lampe 4 m : ≈ ${minutesText(charge / ((battery.lampPerSecond + battery.idlePerSecond) * share) / 60)} min sans bouger`, 'Boost 8 m : 10 s coûtent 1 min de lampe');
  }
  if (battery.perMetre * share > 0) lines.push(`Rouler : ≈ ${Math.floor(charge / battery.perMetre / share)} m restants`);
  const rest = world.restCost * share;
  const parts = [robotModeLabels[posture.mode], world.body.boosting ? 'lampe en boost' : world.body.lamp ? 'lampe' : '', posture.arms ? 'bras sortis' : '', posture.held ? 'objet porté' : ''].filter(Boolean).join(' + ');
  lines.push(`Consommation : ${parts}${rest > 0 ? `, ≈ ${minutesText(charge / rest / 60)} min sans bouger` : ''}`);
  const capsule = world.charging ? world.capsules.state(world.charging)?.reserve : undefined;
  if (capsule !== undefined) {
    const left = capsuleRecharges(capsule, battery.capacity);
    lines.push(`En charge · réserve de la capsule : ${left > 1 ? `${left} recharges` : left === 1 ? '1 recharge' : 'presque vide'}`);
  }
  if (world.body.empty) lines.push('Batterie épuisée : recommencez la salle');
  return lines;
}

export function mountSettingsPanel(corner: HTMLElement, source: () => CornerSource, actions: CornerActions, close: () => void) {
  const button = (className: string, label: string) => {
    const element = Object.assign(document.createElement('button'), { type: 'button', className, tabIndex: -1 });
    element.setAttribute('aria-label', label);
    element.addEventListener('pointerdown', event => event.preventDefault());
    return element;
  };
  const panel = Object.assign(document.createElement('div'), { className: 'player-pop player-settings' });
  panel.dataset.gameSettings = '';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Réglages du jeu');
  panel.hidden = true;
  const qualities = Object.assign(document.createElement('div'), { className: 'player-quality' });
  qualities.setAttribute('role', 'radiogroup');
  qualities.setAttribute('aria-label', 'Qualité du jeu');
  const showQuality = (current: Quality) => {
    for (const choice of qualityButtons) choice.setAttribute('aria-checked', String(choice.dataset.quality === current));
  };
  const qualityButtons = QUALITIES.map(item => {
    const choice = button('', item.label);
    choice.setAttribute('role', 'radio');
    choice.dataset.quality = item.id;
    choice.append(Object.assign(document.createElement('b'), { textContent: item.label }), Object.assign(document.createElement('small'), { textContent: item.note }));
    choice.onclick = () => showQuality(actions.quality(item.id));
    return choice;
  });
  qualities.append(...qualityButtons);
  // Full screen (greg, 2026-12-11): the view alone, its HUD included; the same button leaves it.
  const screen = button('player-help-button player-fullscreen', 'Plein écran');
  screen.dataset.fullscreen = '';
  const stage = corner.parentElement;
  const showScreen = () => {
    const on = Boolean(document.fullscreenElement);
    screen.innerHTML = `${icon('fit')}<span>${on ? 'Quitter le plein écran' : 'Plein écran'}</span>`;
    screen.setAttribute('aria-label', on ? 'Quitter le plein écran' : 'Plein écran');
    screen.setAttribute('aria-pressed', String(on));
  };
  screen.hidden = !stage?.requestFullscreen;
  screen.onclick = () => {
    close();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void stage?.requestFullscreen().catch(() => undefined);
  };
  document.addEventListener('fullscreenchange', showScreen);
  showScreen();
  // The sound cut (JOUEUR-1): one button, its icon and words say what a click does.
  const sound = button('player-help-button player-sound', 'Couper le son');
  sound.dataset.soundToggle = '';
  const showSound = () => {
    const off = soundMuted();
    sound.innerHTML = `${playIcon(off ? 'sound' : 'muted')}<span>${off ? 'Remettre le son' : 'Couper le son'}</span>`;
    sound.setAttribute('aria-label', off ? 'Remettre le son' : 'Couper le son');
    sound.setAttribute('aria-pressed', String(off));
  };
  sound.onclick = () => { soundMuted(!soundMuted()); showSound(); };
  showSound();
  // The keyboard (greg, 2026-12-27): found alone, or chosen; the keys keep their place, their letters follow.
  const keyboard = Object.assign(document.createElement('label'), { className: 'player-keyboard', hidden: fingerDriven() });
  const kinds = document.createElement('select');
  kinds.dataset.keyboard = '';
  const drives = document.createElement('small');
  const showKeyboard = () => {
    kinds.replaceChildren(new Option(`Automatique (${foundKeyboard().toUpperCase()})`, 'auto'), ...(Object.keys(KEYBOARD_LABELS) as KeyboardKind[]).map(kind => new Option(KEYBOARD_LABELS[kind], kind)));
    kinds.value = keyboardChoice();
    drives.textContent = `Conduire : ${['Z', 'Q', 'S', 'D'].map(key => keyCap(key)).join(' ')} · Vue : ${keyCap('A')}`;
  };
  kinds.onchange = () => {
    keyboardChoice(kinds.value as KeyboardChoice);
    showKeyboard();
    // The keys go back to R-01.
    kinds.blur();
  };
  keyboard.append('Clavier', kinds, drives);
  const helpButton = button('player-help-button', 'Aide : commandes du robot');
  helpButton.dataset.commandsHelp = '';
  helpButton.innerHTML = `${icon('help')}<span>Aide : commandes du robot</span>`;
  // Start again (greg, 2026-12-22): asked twice, since what was done in the room is lost.
  const restart = button('player-help-button player-restart', 'Recommencer');
  restart.dataset.restartRoom = '';
  restart.hidden = !actions.restart;
  const askRestart = (asked: boolean) => {
    restart.toggleAttribute('data-asked', asked);
    const label = asked ? 'Tout recommencer ? Confirmer' : 'Recommencer';
    restart.innerHTML = `${icon('reset')}<span>${label}</span>`;
    restart.setAttribute('aria-label', label);
  };
  askRestart(false);
  restart.onclick = () => {
    if (!restart.hasAttribute('data-asked')) return askRestart(true);
    close();
    actions.restart?.();
  };
  /** What the page itself opens: its other settings, its pause menu (greg, 2026-12-27: no bar above the view). */
  const pageButton = (name: string, sign: string, label: string, act: (() => void) | undefined) => {
    if (!act) return [];
    const element = button('player-help-button', label);
    element.dataset[name] = '';
    element.innerHTML = `${sign}<span>${label}</span>`;
    element.onclick = () => { close(); act(); };
    return [element];
  };
  panel.append(Object.assign(document.createElement('h4'), { textContent: 'Qualité du jeu' }), qualities, keyboard, sound, screen,
    ...pageButton('moreSettings', playIcon('settings'), 'Autres réglages', actions.settings), helpButton, restart,
    ...pageButton('openMenu', icon('pause'), 'Pause, nouvelle partie', actions.menu));
  // The help: three columns of the commands R-01 has here, written when it opens.
  const help = Object.assign(document.createElement('dialog'), { className: 'studio-modal commands-help' });
  help.dataset.commandsDialog = '';
  help.setAttribute('aria-label', 'Commandes du robot');
  helpButton.onclick = () => {
    close();
    const columns = commandColumns(source());
    help.innerHTML = `<h2>Commandes du robot</h2><div class="commands-grid">${columns.map(column => `<section><h3>${column.title}</h3>${column.rows.map(row =>
      `<p><span>${row.label}</span><span>${row.keys.map(key => `<kbd>${keyCap(key)}</kbd>`).join('')}${row.also ? ` ${row.also}` : ''}</span></p>`).join('')}</section>`).join('')}</div>
      <p class="hint">Seulement ce que R-01 sait faire ici. Lettres d’un autre clavier ? Réglages du jeu, « Clavier ».</p><form method="dialog"><button data-close>Fermer</button></form>`;
    help.showModal();
  };
  corner.append(panel);
  corner.parentElement?.append(help);
  return {
    panel,
    batteryLines,
    /** The panel opens: the quality the page uses now. */
    show() { showQuality(actions.quality()); showSound(); showKeyboard(); askRestart(false); },
    dispose() {
      document.removeEventListener('fullscreenchange', showScreen);
      panel.remove();
      help.remove();
    },
  };
}
