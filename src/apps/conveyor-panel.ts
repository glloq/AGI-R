import type { Entity, Room } from '../content/room';
import { LINE_DEFAULTS, LINE_LIMITS, LINE_SIDES, lineOfPiece, withConveyorLine, type ConveyorLine } from '../content/conveyor-line';
import { CONVEYOR_FORMATS, CONVEYOR_LIMITS, conveyorFormat, conveyorSize, withConveyorSize, withConveyorTurned, type ConveyorSize } from '../content/conveyor-size';
import { withBeltStyle } from '../content/conveyor-look';
import { beltLookRow } from './belt-look-panel';
import { el } from './dom';

type Update = (id: string, change: (entity: Entity) => Entity, live?: boolean) => void;

const metres = (value: number) => value >= 1 ? `${String(Math.round(value * 100) / 100).replace('.', ',')} m` : `${Math.round(value * 100)} cm`;
const SLIDERS: readonly [keyof ConveyorSize, string][] = [['length', 'Longueur'], ['width', 'Largeur'], ['height', 'Hauteur']];

/**
 * « Convoyeur » of the inspector (lot TAPIS-1): a ready size in one click, then its length,
 * width and height in metres, and a quarter turn. The model follows (legs every 1,6 m at most,
 * the scrolling belt as wide as the bed); speed and way stay in the conveyor's own fields.
 */
export function conveyorSection(entity: Entity, update: Update): HTMLElement {
  const section = el('section', { className: 'form-settings platform-settings conveyor-settings' },
    el('h3', { title: 'Le modèle suit en mètres : des pieds tous les 1,6 m au plus, la bande qui défile sur toute la longueur. Sous 20 cm de haut, il descend jusqu’au sol.' }, 'Convoyeur'));
  section.dataset.formSettings = 'conveyor';
  const change = (make: (item: Entity) => Entity, live = false) => {
    let next: Entity | undefined;
    update(entity.id, item => (next = make(item)), live);
    if (!live && next) section.replaceWith(conveyorSection(next, update));
  };
  const current = conveyorFormat(entity);
  const formats = CONVEYOR_FORMATS.map(format => {
    const b = el('button', { type: 'button', className: 'platform-choice', title: `${metres(format.size.length)} × ${metres(format.size.width)}, ${metres(format.size.height)} de haut` });
    b.innerHTML = `<span>${format.label}</span>`;
    b.setAttribute('aria-pressed', String(current?.id === format.id));
    b.dataset.conveyorFormat = format.id;
    b.onclick = () => change(item => withConveyorSize(item, format.size));
    return b;
  });
  const row = el('div', { className: 'platform-choices', role: 'group' }, ...formats);
  row.setAttribute('aria-label', 'Taille prête');
  section.append(el('div', { className: 'platform-group' }, el('span', { className: 'platform-label' }, 'Taille prête'), row));
  const size = conveyorSize(entity);
  for (const [key, label] of SLIDERS) {
    const [min, max] = CONVEYOR_LIMITS[key];
    const input = el('input', { type: 'range', min: String(min), max: String(max), step: key === 'length' ? '0.1' : '0.05', value: String(size[key]) });
    input.setAttribute('aria-label', label);
    input.dataset.conveyorSize = key;
    const shown = el('output', {}, metres(size[key]));
    input.oninput = () => { shown.textContent = metres(input.valueAsNumber); change(item => withConveyorSize(item, { [key]: input.valueAsNumber }), true); };
    input.onchange = () => change(item => withConveyorSize(item, { [key]: input.valueAsNumber }));
    section.append(el('label', { className: 'settings-slider form-param' }, label, input, shown));
  }
  if (entity.mechanism?.type === 'conveyor') section.append(beltLookRow(entity.mechanism, style => change(item => (item.mechanism?.type === 'conveyor' ? { ...item, mechanism: withBeltStyle(item.mechanism, style) } : item))));
  // Lot CONVOYEURS-1: the same dressings as the lines drawn by points.
  const dress = el('div', { className: 'platform-choices', role: 'group' });
  dress.setAttribute('aria-label', 'Habillage');
  const now = entity.mechanism?.type === 'conveyor' ? entity.mechanism.sides ?? 'bare' : 'bare';
  for (const [value, label, help] of LINE_SIDES) {
    const b = el('button', { type: 'button', className: 'platform-choice', title: help }, label);
    b.dataset.conveyorSides = value;
    b.setAttribute('aria-pressed', String(now === value));
    b.onclick = () => change(item => {
      if (item.mechanism?.type !== 'conveyor') return item;
      const { sides: _sides, ...rest } = item.mechanism;
      void _sides;
      return { ...item, mechanism: value === 'bare' ? rest : { ...rest, sides: value } } as Entity;
    });
    dress.append(b);
  }
  section.append(el('div', { className: 'platform-group' }, el('span', { className: 'platform-label' }, 'Habillage'), dress));
  const turn = el('button', { type: 'button', className: 'platform-choice' }, 'Tourner d’un quart');
  turn.dataset.conveyorTurn = '';
  turn.title = 'La bande porte selon l’autre axe ; longueur et largeur restent';
  turn.onclick = () => change(withConveyorTurned);
  section.append(turn);
  return section;
}

type RoomEdit = (change: (room: Room) => Room, select?: string) => void;

/**
 * « Convoyeur tracé » of the inspector (lot CONVOYEURS-1, docs/132): a piece of a line laid by
 * points in « Outils › Plateformes › Tapis roulants ». What it changes is the whole line's: dressing of its edges,
 * width, speed and way; its points are moved in the tool, where they show in the view.
 */
export function lineSection(entity: Entity, room: Room, edit: RoomEdit | undefined, openTool?: (line: string) => void): HTMLElement {
  const line = lineOfPiece(room, entity)!;
  const section = el('section', { className: 'form-settings platform-settings conveyor-settings' }, el('h3', { title: 'Chaque tronçon est un convoyeur à part dans « Orchestrer » (marche, sens, vitesse).' }, 'Convoyeur tracé'));
  section.dataset.formSettings = 'conveyor-line';
  const count = Math.max(0, line.points.length - 1);
  section.append(el('p', { className: 'hint' }, `Tronçon ${entity.id.slice(line.id.length + 1)} sur ${count} de la ligne « ${line.id} » : ce qui suit vaut pour toute la ligne.`));
  const change = (next: Partial<ConveyorLine>) => edit?.(current => {
    const made = withConveyorLine(current, { ...line, ...next });
    return 'reason' in made ? current : made.room;
  }, entity.id);
  section.append(beltLookRow(line, style => edit?.(current => {
    const made = withConveyorLine(current, withBeltStyle(line, style));
    return 'reason' in made ? current : made.room;
  }, entity.id)));
  const dress = el('div', { className: 'platform-choices', role: 'group' });
  dress.setAttribute('aria-label', 'Habillage');
  for (const [value, label, help] of LINE_SIDES) {
    const b = el('button', { type: 'button', className: 'platform-choice', title: help }, label);
    b.dataset.conveyorSides = value;
    b.setAttribute('aria-pressed', String((line.sides ?? 'bare') === value));
    b.onclick = () => {
      const { sides: _sides, ...rest } = line;
      void _sides;
      edit?.(current => {
        const made = withConveyorLine(current, value === 'bare' ? rest : { ...rest, sides: value });
        return 'reason' in made ? current : made.room;
      }, entity.id);
    };
    dress.append(b);
  }
  section.append(el('div', { className: 'platform-group' }, el('span', { className: 'platform-label' }, 'Habillage'), dress));
  const width = el('input', { type: 'range', min: String(LINE_LIMITS.width[0]), max: String(LINE_LIMITS.width[1]), step: '0.05', value: String(line.width ?? LINE_DEFAULTS.width) });
  width.setAttribute('aria-label', 'Largeur');
  width.dataset.conveyorLineWidth = '';
  const shownWidth = el('output', {}, metres(line.width ?? LINE_DEFAULTS.width));
  width.oninput = () => { shownWidth.textContent = metres(width.valueAsNumber); };
  width.onchange = () => change({ width: width.valueAsNumber });
  section.append(el('label', { className: 'settings-slider form-param' }, 'Largeur', width, shownWidth));
  const speedNow = line.speed ?? LINE_DEFAULTS.speed;
  const speed = el('input', { type: 'range', min: '0.1', max: '2', step: '0.1', value: String(Math.abs(speedNow)) });
  speed.setAttribute('aria-label', 'Vitesse');
  speed.dataset.conveyorLineSpeed = '';
  const shownSpeed = el('output', {}, `${String(Math.abs(speedNow)).replace('.', ',')} m/s`);
  speed.oninput = () => { shownSpeed.textContent = `${String(speed.valueAsNumber).replace('.', ',')} m/s`; };
  speed.onchange = () => change({ speed: Math.sign(speedNow || 1) * speed.valueAsNumber });
  section.append(el('label', { className: 'settings-slider form-param' }, 'Vitesse', speed, shownSpeed));
  const reverse = el('button', { type: 'button', className: 'platform-choice' }, 'Inverser le sens');
  reverse.dataset.conveyorLineReverse = '';
  reverse.title = speedNow >= 0 ? 'Elle porte du premier point vers le dernier' : 'Elle porte du dernier point vers le premier';
  reverse.onclick = () => change({ speed: -speedNow });
  section.append(reverse);
  if (openTool) {
    const points = el('button', { type: 'button', className: 'platform-choice' }, 'Modifier les points');
    points.dataset.conveyorLineEdit = '';
    points.onclick = () => openTool(line.id);
    section.append(points);
  }
  section.append(el('p', { className: 'hint' }, 'Ses points se déplacent dans Outils › Plateformes › Tapis roulants.'));
  return section;
}
