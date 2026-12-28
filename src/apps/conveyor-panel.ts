import type { Entity, Room } from '../content/room';
import { curveFor, LINE_BANK, LINE_DEFAULTS, LINE_LIMITS, LINE_SIDES, LINE_TURNS, lineHold, lineName, tightTurns, turnOf, withTurns, lineOfPiece, withConveyorLine, withLineCommand, type ConveyorLine } from '../content/conveyor-line';
import { CONVEYOR_FORMATS, CONVEYOR_LIMITS, conveyorFormat, conveyorSize, withConveyorSize, withConveyorTurned, type ConveyorSize } from '../content/conveyor-size';
import { withBeltStyle } from '../content/conveyor-look';
import { beltLookRow } from './belt-look-panel';
import { driven } from '../content/fitting-place';
import { fittingsSection } from './fittings-panel';
import { el } from './dom';

type Update = (id: string, change: (entity: Entity) => Entity, live?: boolean) => void;

const metres = (value: number) => value >= 1 ? `${String(Math.round(value * 100) / 100).replace('.', ',')} m` : `${Math.round(value * 100)} cm`;
const SLIDERS: readonly [keyof ConveyorSize, string][] = [['length', 'Longueur'], ['width', 'Largeur'], ['height', 'Hauteur']];

/**
 * « Convoyeur » of the inspector (lot TAPIS-1): a ready size in one click, then its length,
 * width and height in metres, and a quarter turn. The model follows (legs every 1,6 m at most,
 * the scrolling belt as wide as the bed); speed and way stay in the conveyor's own fields.
 */
export function conveyorSection(entity: Entity, update: Update, room?: Room, edit?: RoomEdit): HTMLElement {
  const section = el('section', { className: 'form-settings platform-settings conveyor-settings' },
    el('h3', { title: 'Le modèle suit en mètres : des pieds tous les 1,6 m au plus, la bande qui défile sur toute la longueur. Sous 20 cm de haut, il descend jusqu’au sol.' }, 'Convoyeur'));
  section.dataset.formSettings = 'conveyor';
  const change = (make: (item: Entity) => Entity, live = false) => {
    let next: Entity | undefined;
    update(entity.id, item => (next = make(item)), live);
    if (!live && next) section.replaceWith(conveyorSection(next, update, room && { ...room, entities: room.entities.map(item => (item.id === entity.id ? next! : item)) }, edit));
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
  // The motor of the belt, and what it is plugged to (docs/172).
  if (room && edit && driven(entity)) section.append(fittingsSection(entity, room, edit));
  return section;
}

/** « Commande » (TAPIS-4): one command for the whole line, or one for each of its pieces. */
export function commandRow(together: boolean, set: (together: boolean) => void): HTMLElement {
  const row = el('div', { className: 'platform-choices', role: 'group' });
  row.setAttribute('aria-label', 'Commande');
  for (const [value, label, help] of [
    [true, 'Toute la ligne', 'Un seul ordre dans « Orchestrer » met en marche, arrête, inverse ou règle toute la ligne'],
    [false, 'Chaque tronçon', 'Chaque tronçon reçoit ses propres ordres dans « Orchestrer »'],
  ] as const) {
    const b = el('button', { type: 'button', className: 'platform-choice', title: help }, label);
    b.dataset.beltCommand = value ? 'line' : 'piece';
    b.setAttribute('aria-pressed', String(together === value));
    b.onclick = () => { if (together !== value) set(value); };
    row.append(b);
  }
  return el('div', { className: 'platform-group' }, el('span', { className: 'platform-label' }, 'Commande'), row);
}

const figure = (value: number) => String(Math.round(value * 10) / 10).replace('.', ',');
const BANKS = [[10, 'Léger'], [LINE_BANK, 'Moyen'], [26, 'Fort']] as const;

/** « Virages » (docs/223): square corners, curves of a radius, or curves banked for the speed. */
function turnRows(line: ConveyorLine, redraw: (make: (now: ConveyorLine) => ConveyorLine) => void): HTMLElement[] {
  const group = (label: string, buttons: HTMLElement[]) => {
    const row = el('div', { className: 'platform-choices', role: 'group' }, ...buttons);
    row.setAttribute('aria-label', label);
    return el('div', { className: 'platform-group' }, el('span', { className: 'platform-label' }, label), row);
  };
  const now = turnOf(line);
  const out: HTMLElement[] = [group('Virages', LINE_TURNS.map(([value, label, help]) => {
    const b = el('button', { type: 'button', className: 'platform-choice', title: help }, label);
    b.dataset.beltTurns = value;
    b.setAttribute('aria-pressed', String(now === value));
    b.onclick = () => redraw(item => withTurns(item, curveFor(value, item.curve)));
    return b;
  }))];
  const { curve } = line;
  if (!curve) return out;
  const radius = el('input', { type: 'range', min: String(LINE_LIMITS.radius[0]), max: String(LINE_LIMITS.radius[1]), step: '0.1', value: String(curve.radius) });
  radius.setAttribute('aria-label', 'Rayon des virages');
  radius.dataset.beltRadius = '';
  const shown = el('output', {}, metres(curve.radius));
  radius.oninput = () => { shown.textContent = metres(radius.valueAsNumber); };
  radius.onchange = () => redraw(item => withTurns(item, { ...item.curve, radius: radius.valueAsNumber }));
  out.push(el('label', { className: 'settings-slider form-param', title: 'Mesuré au milieu de la bande ; réduit tout seul là où les côtés sont trop courts' }, 'Rayon', radius, shown));
  if (curve.bank) out.push(group('Relevé', BANKS.map(([bank, label]) => {
    const b = el('button', { type: 'button', className: 'platform-choice', title: `Le bord extérieur penche de ${bank}° au milieu du virage` }, `${label} (${bank}°)`);
    b.dataset.beltBank = String(bank);
    b.setAttribute('aria-pressed', String(curve.bank === bank));
    b.onclick = () => redraw(item => withTurns(item, { radius: item.curve?.radius ?? curve.radius, bank }));
    return b;
  })));
  const hold = lineHold(line);
  const speed = Math.abs(line.speed ?? LINE_DEFAULTS.speed);
  const tight = tightTurns(line);
  const words = [
    ...(hold === undefined ? [] : [speed > hold ? `À ${figure(speed)} m/s, R-01 glisse vers l’extérieur : il tient jusqu’à ${figure(Math.floor(hold * 10) / 10)} m/s dans ces virages.${curve.bank ? '' : ' Des virages relevés ou plus larges le retiennent.'}` : `R-01 tient dans ces virages jusqu’à ${figure(Math.floor(hold * 10) / 10)} m/s.`]),
    ...(tight.length ? [`${tight.length > 1 ? `Les coins ${tight.join(', ')} restent` : `Le coin ${tight[0]} reste`} à angle droit : côtés trop courts pour une courbe de cette largeur.`] : []),
  ];
  if (words.length) {
    const hint = el('p', { className: 'hint' }, words.join(' '));
    hint.dataset.beltTurnsHint = '';
    out.push(hint);
  }
  return out;
}

type RoomEdit = (change: (room: Room) => Room, select?: string) => void;

/**
 * « Tapis tracé » of the inspector (lot CONVOYEURS-1, docs/132): a piece of a line laid by
 * points in « Outils › Plateformes › Tapis ». What it changes is the whole line's: dressing of its edges,
 * width, speed and way; its points are moved in the tool, where they show in the view.
 */
export function lineSection(entity: Entity, room: Room, edit: RoomEdit | undefined, openTool?: (line: string) => void): HTMLElement {
  const line = lineOfPiece(room, entity)!;
  const section = el('section', { className: 'form-settings platform-settings conveyor-settings' }, el('h3', {}, 'Tapis tracé'));
  section.dataset.formSettings = 'conveyor-line';
  const count = Math.max(0, line.points.length - 1);
  section.append(el('p', { className: 'hint' }, `${entity.shape === 'curve' ? `Virage ${entity.id.slice(line.id.length + 2)}` : `Tronçon ${entity.id.slice(line.id.length + 1)} sur ${count}`} de « ${lineName(line)} » : ce qui suit vaut pour toute la ligne.`));
  // From the line as it is now: this sheet may show an earlier state while one of its sliders is used.
  const redraw = (make: (now: ConveyorLine) => ConveyorLine) => edit?.(current => {
    const now = current.conveyorLines?.find(item => item.id === line.id);
    const made = now && withConveyorLine(current, make(now));
    return !made || 'reason' in made ? current : made.room;
  }, entity.id);
  const change = (next: Partial<ConveyorLine>) => redraw(now => ({ ...now, ...next }));
  section.append(beltLookRow(line, style => redraw(now => withBeltStyle(now, style))));
  const dress = el('div', { className: 'platform-choices', role: 'group' });
  dress.setAttribute('aria-label', 'Habillage');
  for (const [value, label, help] of LINE_SIDES) {
    const b = el('button', { type: 'button', className: 'platform-choice', title: help }, label);
    b.dataset.conveyorSides = value;
    b.setAttribute('aria-pressed', String((line.sides ?? 'bare') === value));
    b.onclick = () => redraw(now => {
      const { sides: _sides, ...rest } = now;
      void _sides;
      return value === 'bare' ? rest : { ...rest, sides: value };
    });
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
  const speed = el('input', { type: 'range', min: '0.1', max: '3', step: '0.1', value: String(Math.abs(speedNow)) });
  speed.setAttribute('aria-label', 'Vitesse');
  speed.dataset.conveyorLineSpeed = '';
  const shownSpeed = el('output', {}, `${String(Math.abs(speedNow)).replace('.', ',')} m/s`);
  speed.oninput = () => { shownSpeed.textContent = `${String(speed.valueAsNumber).replace('.', ',')} m/s`; };
  speed.onchange = () => redraw(now => ({ ...now, speed: Math.sign(now.speed ?? 1) * speed.valueAsNumber }));
  section.append(el('label', { className: 'settings-slider form-param' }, 'Vitesse', speed, shownSpeed));
  const reverse = el('button', { type: 'button', className: 'platform-choice' }, 'Inverser le sens');
  reverse.dataset.conveyorLineReverse = '';
  reverse.title = speedNow >= 0 ? 'Elle porte du premier point vers le dernier' : 'Elle porte du dernier point vers le premier';
  reverse.onclick = () => redraw(now => ({ ...now, speed: -(now.speed ?? LINE_DEFAULTS.speed) }));
  section.append(reverse);
  if (count > 1) section.append(...turnRows(line, redraw));
  if (count > 1) section.append(commandRow(!line.apart, together => edit?.(current => withLineCommand(current, current.conveyorLines?.find(item => item.id === line.id) ?? line, together), entity.id)));
  if (edit && driven(entity)) section.append(fittingsSection(entity, room, edit));
  if (openTool) {
    const points = el('button', { type: 'button', className: 'platform-choice' }, 'Modifier les points');
    points.dataset.conveyorLineEdit = '';
    points.onclick = () => openTool(line.id);
    section.append(points);
  }
  else section.append(el('p', { className: 'hint' }, 'Ses points se déplacent dans Outils › Interactions › Plateformes, onglet « Tapis ».'));
  return section;
}
