import { DRIVE_RANGE, driveShares, type DriveDial, type DriveShares } from '../content/robot-drive';
import { DRIVE_STYLES, styleOf, withDrive, writtenShares } from '../content/robot-drive-edit';
import { allowedRobotModes, robotModeLabels, type RobotModeId } from '../content/robot-modes';
import type { Room } from '../content/room';
import { robotDimensions } from '../runtime/robot';
import { ROBOT_MODES } from '../runtime/robot-body';
import { JUMP_CHARGE, JUMP_HEIGHT } from '../runtime/terrain';
import { button, el, hint } from './dom';

/*
 * « Conduite » of R-01 (docs/238 § 4): how fast it goes, turns, pulls away, brakes, jumps and climbs in this level, for all
 * its forms or for one. Each dial says what the player will get, not a share of something.
 */
let form: RobotModeId | undefined;
const DIALS: readonly (readonly [dial: DriveDial, label: string, help: string])[] = [
  ['speed', 'Vitesse', 'Vitesse de pointe sur sol plat, sans boost'],
  ['turn', 'Rotation', 'Vitesse à laquelle il pivote'],
  ['pull', 'Accélération', 'Force avec laquelle il s’élance'],
  ['brake', 'Freinage', 'Force avec laquelle il s’arrête quand on lâche les touches'],
  ['boost', 'Boost', 'Vitesse que le boost (Maj) ajoute ; à 0, il s’élance seulement plus fort'],
  ['jump', 'Saut', 'Hauteur d’un appui sur Espace, puis d’un saut chargé'],
  ['climb', 'Perte en montée', 'Vitesse perdue dans une pente ; à 0, il monte aussi vite que sur le plat'],
  ['grip', 'Adhérence', 'Comment il tient au sol dans les virages ; basse, il glisse partout, comme sur la glace'],
  ['skid', 'Dérapage au boost', 'À quel point il chasse et part en toupie avec le boost ; à 0, jamais'],
  ['push', 'Force de poussée', 'Ce qu’il peut pousser ou traîner sur un sol nu'],
];
const said = (value: number, digits = 1) => value.toLocaleString('fr-FR', { maximumFractionDigits: digits });

/** What a dial gives, in the player's units (`mode`: the form it is read for). */
function outcome(dial: DriveDial, shares: Required<DriveShares>, mode: RobotModeId, scale: number) {
  const top = robotDimensions.speed * scale * shares.speed, { boost, climb, push } = ROBOT_MODES[mode].drive;
  switch (dial) {
    case 'speed': return `${said(top, 2)} m/s`;
    case 'turn': return `${said(1.8 * shares.turn * 180 / Math.PI, 0)} °/s`;
    case 'pull': return `à fond en ${said(top / (3 * shares.pull))} s`;
    case 'brake': return `arrêt en ${said(top / (5 * shares.brake))} s`;
    case 'boost': return `× ${said(1 + (boost - 1) * shares.boost, 2)}`;
    case 'jump': return `${said(JUMP_HEIGHT * shares.jump * 100, 0)} à ${said(JUMP_CHARGE.max * shares.jump * 100, 0)} cm`;
    case 'grip': return `${said(shares.grip * 100, 0)} %`;
    case 'skid': return shares.skid ? `× ${said(shares.skid, 2)}` : 'jamais';
    case 'push': return `${said(push * shares.push, 0)} kg`;
    // On a ramp of 20°, which is what an author sees.
    case 'climb': return `− ${said(climb * shares.climb * Math.sin(Math.PI / 9) * 100, 0)} % à 20°`;
  }
}

export function drivePanel(room: Room, commit: (change: (room: Room) => Room) => void, refresh: () => void): HTMLElement[] {
  const allowed = allowedRobotModes(room.settings?.robotModes);
  if (form && !allowed.includes(form)) form = undefined;
  const drive = room.settings?.robotDrive, written = writtenShares(drive, form), common = writtenShares(drive);
  const mode = form ?? (allowed.includes('tall') ? 'tall' : allowed[0]!), scale = room.robotScale ?? 1;
  const write = (change: (shares: DriveShares) => DriveShares) => {
    const now = form;
    commit(level => {
      const { robotDrive, ...settings } = level.settings ?? {}, next = withDrive(robotDrive, now, change(writtenShares(robotDrive, now)));
      return { ...level, settings: next || Object.keys(settings).length ? { ...settings, ...(next ? { robotDrive: next } : {}) } : undefined };
    });
    refresh();
  };

  const forms = el('div', { className: 'char-modes', role: 'group' });
  forms.setAttribute('aria-label', 'Forme de R-01');
  for (const id of [undefined, ...allowed]) {
    const apart = id && Object.keys(writtenShares(drive, id)).length > 0;
    const chip = button(`${id ? robotModeLabels[id] : 'Toutes ses formes'}${apart ? ' •' : ''}`, () => { form = id; refresh(); }, id ? `Ce qui change quand il est en « ${robotModeLabels[id]} »` : 'Ce qui vaut dans toutes ses formes');
    chip.dataset.robotDriveForm = id ?? '';
    chip.setAttribute('aria-pressed', String(form === id));
    forms.append(chip);
  }

  const shown: Required<DriveShares> = { ...driveShares(drive, mode), ...(form ? {} : { ...driveShares(common, mode) }) };
  const style = el('select');
  style.dataset.robotDriveStyle = '';
  if (form) style.add(new Option('Comme ses autres formes', 'same'));
  for (const [id, label] of DRIVE_STYLES) style.add(new Option(label, id));
  const now = form && !Object.keys(written).length ? 'same' : styleOf(shown);
  if (now === undefined) style.add(new Option('Réglée à la main', '?', true, true)); else style.value = now;
  style.onchange = () => write(() => {
    const ready = DRIVE_STYLES.find(([id]) => id === style.value)?.[2] ?? {};
    // For one form, a whole style: also where it goes back to the usual figure.
    return form && style.value !== 'same' ? Object.fromEntries(DIALS.map(([dial]) => [dial, ready[dial] ?? 1])) : { ...ready };
  });

  const list = el('div', { className: 'robot-drive' }), outputs = new Map<DriveDial, HTMLOutputElement>();
  const live = { ...shown };
  const say = () => { for (const [dial, output] of outputs) output.textContent = outcome(dial, live, mode, scale); };
  for (const [dial, label, help] of DIALS) {
    const [low, high] = DRIVE_RANGE[dial], own = written[dial] !== undefined;
    const range = el('input', { type: 'range', min: String(low), max: String(high), step: '0.05', value: String(shown[dial]) });
    range.dataset.robotDrive = dial;
    const output = el('output');
    outputs.set(dial, output);
    // The others say what this one changes too: a faster R-01 takes longer to stop.
    range.oninput = () => { live[dial] = range.valueAsNumber; say(); };
    range.onchange = () => write(shares => ({ ...shares, [dial]: range.valueAsNumber }));
    const back = button('↺', () => write(shares => ({ ...shares, [dial]: undefined })), form ? 'Comme ses autres formes' : 'Valeur habituelle');
    back.dataset.robotDriveReset = dial;
    back.setAttribute('aria-label', `${label} : ${form ? 'comme ses autres formes' : 'valeur habituelle'}`);
    back.style.visibility = own ? '' : 'hidden';
    const row = el('div', { className: 'robot-drive-dial', title: help }, el('label', {}, label, range), output, back);
    row.dataset.own = String(own);
    list.append(row);
  }
  say();
  const apart = form ? [] : allowed.filter(id => Object.keys(writtenShares(drive, id)).length);
  const notes = [
    ...(apart.length ? [hint(`Réglée à part : ${apart.map(id => robotModeLabels[id].toLowerCase()).join(', ')}.`)] : []),
    ...(shown.speed > 1.2 || shown.jump > 1.2 ? [hint('Plus rapide ou sautant plus haut, il peut passer là où le niveau l’arrêtait : à essayer avec « Tester ».')] : []),
  ];
  return [...(allowed.length > 1 ? [forms] : []), el('label', { className: 'robot-drive-style' }, 'Conduite', style), list, ...notes];
}
