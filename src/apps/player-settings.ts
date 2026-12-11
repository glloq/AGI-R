import type { CapabilityId } from '../content/level-settings';
import { icon } from './icons';
import { capsuleRecharges } from '../content/capsule';
import type { World } from '../runtime/world';
import { brightness, type CornerActions, type CornerSource } from './player-corner';

/**
 * The panel of the gear (lot HJ-2): the game's quality in three buttons, the brightness, and
 * « Aide », the robot's commands in three short columns. Loaded on the first click on the gear.
 */

/** How a command shows in the help: usable, greyed (known, not yet usable), or left out. */
export type CommandPresence = 'ready' | 'locked' | 'hidden';

interface Command { readonly label: string; readonly keys: readonly string[]; readonly also?: string; readonly needs?: CapabilityId }

/** The robot's commands in three short columns (keys read by position: AZERTY shown). */
const COMMANDS: readonly { readonly title: string; readonly rows: readonly Command[] }[] = [
  { title: 'Se déplacer', rows: [
    { label: 'Avancer, pivoter', keys: ['Z', 'Q', 'S', 'D'], also: 'flèches' },
    { label: 'Petit saut', keys: ['Espace'], needs: 'jump' },
    { label: 'Changer de forme', keys: ['M'], also: 'clic molette' },
    { label: 'Regarder autour', keys: [], also: 'glisser' },
    { label: 'Distance de la vue', keys: [], also: 'molette' },
  ] },
  { title: 'Agir', rows: [
    { label: 'Interagir, ouvrir', keys: ['E'], also: 'clic' },
    { label: 'Cible suivante', keys: ['Tab'] },
    { label: 'Saisir, poser', keys: ['G'], needs: 'gripper' },
    { label: 'Tourner l’objet', keys: ['R', 'T'], needs: 'gripper' },
    { label: 'Lampe', keys: ['F'], also: 'clic droit', needs: 'lamp' },
    { label: 'Boost de la lampe (10 s)', keys: ['L'], needs: 'lamp' },
    { label: 'Carnet', keys: ['N'], needs: 'notebook' },
  ] },
  { title: 'Tête et vue', rows: [
    { label: 'Vue du robot', keys: ['A'] },
    { label: 'Monter, baisser la tête', keys: ['1', '2'] },
    { label: 'Tourner la tête', keys: ['3', '4'] },
    { label: 'Pencher la tête', keys: ['C', 'V'] },
    { label: 'Zoom, jumelles', keys: ['+', '−', 'B'], needs: 'zoom' },
    { label: 'Photo (vue du robot)', keys: ['E'], needs: 'camera' },
    { label: 'Projeter la photo', keys: ['P'], needs: 'projector' },
  ] },
];

/** The help's three columns, for this room: commands of a forbidden capability are left out, those not yet usable greyed. */
export function commandColumns(source: Omit<CornerSource, 'world'>) {
  const head = new Set(['Monter, baisser la tête', 'Tourner la tête', 'Pencher la tête']);
  return COMMANDS.map(column => ({
    title: column.title,
    rows: column.rows.flatMap(row => {
      if (row.label === 'Changer de forme' && !source.modes) return [];
      if (head.has(row.label) && !source.neck) return [];
      const presence = row.needs ? source.presence(row.needs) : 'ready';
      return presence === 'hidden' ? [] : [{ ...row, locked: presence === 'locked' }];
    }),
  }));
}

export type Quality = 'eco' | 'normal' | 'fluid';
const QUALITIES: readonly { id: Quality; label: string; note: string }[] = [
  { id: 'eco', label: 'Éco', note: '20 i/s, allégé' }, { id: 'normal', label: 'Normal', note: '20 i/s' }, { id: 'fluid', label: 'Qualité', note: '30 i/s' },
];


/** What the battery detail says: what is left in lamp time, the boost, the capsule (HJ-2). */
export function batteryLines(world: World): string[] {
  const battery = world.room.battery;
  if (!battery) return [];
  const lines: string[] = [];
  const charge = world.body.charge ?? 0;
  if (battery.lampPerSecond > 0) {
    const minutes = charge / battery.lampPerSecond / 60;
    lines.push(`Lampe 4 m : ≈ ${minutes >= 10 ? Math.round(minutes) : minutes.toFixed(1).replace('.', ',')} min restantes`, 'Boost 8 m : 10 s coûtent 1 min de lampe');
  }
  if (battery.perMetre > 0) lines.push(`Rouler : ≈ ${Math.floor(charge / battery.perMetre)} m restants`);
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
  const lightLabel = Object.assign(document.createElement('label'), { className: 'player-brightness' });
  const light = Object.assign(document.createElement('input'), { type: 'range', min: '0.6', max: '1.8', step: '0.05' });
  light.dataset.brightness = '';
  light.value = String(brightness());
  light.oninput = () => actions.brightness(brightness(Number(light.value)));
  lightLabel.append(Object.assign(document.createElement('h4'), { textContent: 'Luminosité' }), light);
  const helpButton = button('player-help-button', 'Aide : commandes du robot');
  helpButton.dataset.commandsHelp = '';
  helpButton.innerHTML = `${icon('help')}<span>Aide : commandes du robot</span>`;
  panel.append(Object.assign(document.createElement('h4'), { textContent: 'Qualité du jeu' }), qualities, lightLabel, helpButton);
  // The help: three columns of the commands R-01 has here, written when it opens.
  const help = Object.assign(document.createElement('dialog'), { className: 'studio-modal commands-help' });
  help.dataset.commandsDialog = '';
  help.setAttribute('aria-label', 'Commandes du robot');
  helpButton.onclick = () => {
    close();
    const columns = commandColumns(source());
    help.innerHTML = `<h2>Commandes du robot</h2><div class="commands-grid">${columns.map(column => `<section><h3>${column.title}</h3>${column.rows.map(row =>
      `<p${row.locked ? ' class="locked" title="Pas encore disponible"' : ''}><span>${row.label}</span><span>${row.keys.map(key => `<kbd>${key}</kbd>`).join('')}${row.also ? ` ${row.also}` : ''}</span></p>`).join('')}</section>`).join('')}</div>
      <p class="hint">${columns.some(column => column.rows.some(row => row.locked)) ? 'Grisé : pas encore disponible. ' : ''}Touches lues par position (QWERTY : W A S D).</p><form method="dialog"><button>Fermer</button></form>`;
    help.showModal();
  };
  corner.append(panel);
  corner.parentElement?.append(help);
  return {
    panel,
    batteryLines,
    /** The panel opens: the quality the page uses now. */
    show() { showQuality(actions.quality()); },
    dispose() { panel.remove(); help.remove(); },
  };
}
