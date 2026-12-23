import type { Entity, Room } from '../content/room';
import type { BeltStyle } from '../content/conveyor-look';
import { beltLookRow } from './belt-look-panel';
import { hooked, platformAtTop, RAMP_SIDES, RAMP_STEEPNESS, rampFor, rampsOf, runAxis, sideOfSlope, steepnessOf, withRampShape, withSlope, type RampSide } from '../content/platform-ramps';
import { withBeltLead } from '../content/belt-lead';
import { commandRow } from './conveyor-panel';
import { beltLine, extendBelt, flowOf, sideOfFlow, withLineSpeed, withLineStyle } from '../content/belt-chain';
import { extendedPath, holdsOn, MAX_PARTS, PATH_RISE, PATH_STEP, pathLine, pathPoints, withPathPoints } from '../content/platform-path';
import { el } from './dom';

type Update = (id: string, change: (entity: Entity) => Entity, live?: boolean) => void;
/** A change of the whole room (several objects in one undo step), then the object to choose. */
export type RoomEdit = (change: (room: Room) => Room, select?: string) => void;

const cm = (metres: number) => metres >= 1 ? `${Math.round(metres * 100) / 100} m` : `${Math.round(metres * 100)} cm`;
/** Colours of a ramp: the plain grey and the platforms' tints (lot PF-1). */
const COLOURS = [['#8a9aa3', 'Gris'], ['#b8bec4', 'Gris clair'], ['#3f6ea8', 'Bleu'], ['#a8433f', 'Rouge'], ['#4f8a4a', 'Vert'], ['#d8a820', 'Jaune'], ['#a8743f', 'Bois']] as const;

function choices(label: string, name: string, buttons: HTMLButtonElement[]) {
  const row = el('div', { className: 'platform-choices', role: 'group' }, ...buttons);
  row.setAttribute('aria-label', label);
  row.dataset.ramp = name;
  return el('div', { className: 'platform-group' }, el('span', { className: 'platform-label' }, label), row);
}
function choice(label: string, inner: string, pressed: boolean, click: () => void, data: Record<string, string>) {
  const b = el('button', { type: 'button', className: 'platform-choice', title: label });
  b.innerHTML = `${inner}<span>${label}</span>`;
  b.setAttribute('aria-pressed', String(pressed));
  for (const [key, value] of Object.entries(data)) b.dataset[key] = value;
  b.onclick = click;
  return b;
}
const arrow = (side: RampSide) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="8" y="8" width="8" height="8"/><path d="${({ north: 'M12 2v5', south: 'M12 22v-5', west: 'M2 12h5', east: 'M22 12h-5' } as const)[side]}" stroke-width="3"/></svg>`;

/**
 * An option of a platform's sheet (docs/103, INSPECTEUR-3): a fold, open when the platform uses
 * it, so a plain platform shows its shape first and its unused options in one line each.
 */
export function platformFold(className: string, title: string, open: boolean): HTMLElement {
  const fold = el('details', { className: `${className} platform-fold` }, el('summary', {}, title)) as HTMLDetailsElement;
  fold.open = open;
  return fold;
}

/**
 * « Rampes » of a platform's sheet (lot PF-4, docs/92): a ramp added on a side, from the floor
 * to the deck, tied to the platform (it follows its height); the ramps already there listed.
 */
export function platformRampsGroup(entity: Entity, room: Room | undefined, edit: RoomEdit | undefined): HTMLElement | undefined {
  if (!room || !edit || entity.route) return undefined;
  const ramps = rampsOf(room, entity.id);
  const taken = new Set(ramps.map(ramp => sideOfSlope(ramp.slope!)));
  const box = platformFold('platform-ramps', 'Rampes', ramps.length > 0);
  box.dataset.platformRamps = String(ramps.length);
  const add = (Object.keys(RAMP_SIDES) as RampSide[]).map(side => {
    const b = choice(RAMP_SIDES[side].label, arrow(side), taken.has(side), () => {
      if (taken.has(side)) {
        const ramp = ramps.find(item => sideOfSlope(item.slope!) === side)!;
        edit(current => current, ramp.id);
        return;
      }
      const made = rampFor(room, entity, side);
      edit(current => ({ ...current, entities: [...current.entities, rampFor(current, current.entities.find(item => item.id === entity.id) ?? entity, side)] }), made.id);
    }, { rampSide: side });
    b.title = taken.has(side) ? `Choisir la rampe côté ${RAMP_SIDES[side].label.toLowerCase()}` : `Ajouter une rampe côté ${RAMP_SIDES[side].label.toLowerCase()} : du sol au plateau, elle suit sa hauteur`;
    return b;
  });
  box.append(choices('Ajouter une rampe', 'add', add));
  box.append(el('p', { className: 'hint' }, ramps.length
    ? `${ramps.length} rampe${ramps.length > 1 ? 's' : ''} liée${ramps.length > 1 ? 's' : ''} : elle${ramps.length > 1 ? 's suivent' : ' suit'} la hauteur de la plateforme.`
    : 'Un côté : une rampe du sol au plateau, liée à la plateforme.'));
  return box;
}

/**
 * « Rampe » of the inspector (lot PF-4): its rise, steepness, width, the way it rises, slippery
 * or not, its colour. Tied to a platform, its rise is the platform's (the sheet says so).
 */
export function rampSection(entity: Entity, update: Update, room?: Room, edit?: RoomEdit): HTMLElement {
  const section = el('section', { className: 'form-settings platform-settings ramp-settings' }, el('h3', {}, 'Rampe'));
  section.dataset.formSettings = 'ramp';
  const change = (next: (ramp: Entity) => Entity, live = false) => {
    let made: Entity | undefined;
    update(entity.id, ramp => (made = next(ramp)), live);
    if (!live && made) section.replaceWith(rampSection(made, update, room, edit));
  };
  const platform = entity.parent ? room?.entities.find(item => item.id === entity.parent) : undefined;
  const slope = entity.slope ?? '+z';
  const axis = runAxis(slope);
  const other = axis === 0 ? 2 : 0;
  const steepness = steepnessOf(entity);
  section.append(el('p', { className: 'hint' }, `Montée ${cm(entity.size[1])} sur ${cm(entity.size[axis])}.`));
  if (platform) {
    const tie = el('p', { className: 'hint' }, `Liée à « ${platform.label} » : elle suit sa hauteur. `);
    tie.dataset.rampParent = platform.id;
    if (edit) {
      const loose = el('button', { type: 'button', className: 'linkish' }, 'Détacher');
      loose.dataset.rampDetach = '';
      loose.onclick = () => change(ramp => { const { parent: _parent, ...rest } = ramp; void _parent; return rest as Entity; });
      tie.append(loose);
    }
    section.append(tie);
  } else {
    // Answer 727: leaning on a platform, it hooks onto it (its height, then follows it).
    const lean = room ? platformAtTop(room, entity) : undefined;
    if (lean) {
      const hook = el('button', { type: 'button', className: 'platform-choice' }, `Accrocher à « ${lean.platform.label} »`);
      hook.dataset.rampHook = lean.platform.id;
      hook.title = 'La rampe prend la hauteur de la plateforme et la suit';
      hook.onclick = () => change(ramp => hooked(ramp, lean.platform, lean.side));
      section.append(hook);
    }
    const rise = el('input', { type: 'range', min: '0.05', max: '2', step: '0.01', value: String(entity.size[1]) });
    rise.setAttribute('aria-label', 'Montée');
    rise.dataset.rampRise = '';
    rise.oninput = () => change(ramp => withRampShape(ramp, { height: rise.valueAsNumber }), true);
    rise.onchange = () => change(ramp => withRampShape(ramp, { height: rise.valueAsNumber }));
    section.append(el('label', { className: 'settings-slider form-param' }, 'Montée', rise));
  }
  section.append(choices('Pente', 'steepness', RAMP_STEEPNESS.map(item => {
    const b = choice(item.label, '', Math.abs(item.value - steepness) < 0.01, () => change(ramp => withRampShape(ramp, { steepness: item.value })), { rampSteepness: String(item.value) });
    b.title = item.title;
    return b;
  })));
  const width = el('input', { type: 'range', min: '0.3', max: '3', step: '0.05', value: String(entity.size[other]) });
  width.setAttribute('aria-label', 'Largeur');
  width.dataset.rampWidth = '';
  const shown = el('output', {}, cm(entity.size[other]));
  width.oninput = () => { shown.textContent = cm(width.valueAsNumber); change(ramp => withRampShape(ramp, { width: width.valueAsNumber }), true); };
  width.onchange = () => change(ramp => withRampShape(ramp, { width: width.valueAsNumber }));
  section.append(el('label', { className: 'settings-slider form-param' }, 'Largeur', width, shown));
  // The way it rises: towards the platform when tied (turning it would leave the platform).
  if (!platform) section.append(choices('Monte vers', 'slope', (Object.keys(RAMP_SIDES) as RampSide[]).map(side =>
    choice(RAMP_SIDES[side].label, arrow(side), slope === ({ north: '-z', south: '+z', west: '-x', east: '+x' } as const)[side],
      () => change(ramp => withSlope(ramp, ({ north: '-z', south: '+z', west: '-x', east: '+x' } as const)[side])), { rampSlope: side }))));
  const icy = entity.physics?.material === 'ice';
  section.append(choices('Surface', 'surface', [
    choice('Normale', '', !icy, () => change(ramp => { const { physics: _physics, ...rest } = ramp; void _physics; return rest as Entity; }), { rampSurface: 'normal' }),
    choice('Glissante', '', icy, () => change(ramp => ({ ...ramp, physics: { material: 'ice' } }) as Entity), { rampSurface: 'ice' }),
  ]));
  if (icy) section.append(el('p', { className: 'hint' }, 'Glissante : R-01 ne peut pas la remonter (toboggan).'));
  section.append(choices('Couleur', 'colour', COLOURS.map(([colour, label]) =>
    choice(label, `<span class="platform-swatch" style="background:${colour}"></span>`, entity.color.toLowerCase() === colour, () => change(ramp => ({ ...ramp, color: colour })), { rampColour: colour }))));
  return section;
}

/**
 * « Tapis roulant » of a floor belt (lot PF-6, docs/92): the line goes on from its last piece
 * towards a side (straight or a quarter turn), its length, the line's speed and way.
 */
export function beltSection(entity: Entity, update: Update, room: Room | undefined, edit: RoomEdit | undefined): HTMLElement | undefined {
  if (!room || !edit) return undefined;
  const line = beltLine(room, entity);
  const last = line[line.length - 1]!;
  const section = el('section', { className: 'form-settings platform-settings belt-settings' }, el('h3', {}, 'Tapis roulant'));
  section.dataset.formSettings = 'belt';
  section.dataset.beltPieces = String(line.length);
  const flow = sideOfFlow(last);
  const mechanism = entity.mechanism as { speed: number };
  section.append(el('p', { className: 'hint' }, `${line.length} tronçon${line.length > 1 ? 's' : ''}, ${String(Math.abs(mechanism.speed)).replace('.', ',')} m/s vers ${RAMP_SIDES[sideOfFlow(entity)].label.toLowerCase()} ici.`));
  const opposite = { north: 'south', south: 'north', west: 'east', east: 'west' } as const;
  const sides = (Object.keys(RAMP_SIDES) as RampSide[]).map(side => {
    const b = choice(RAMP_SIDES[side].label, arrow(side), false, () => {
      const next = extendBelt(room, last, side);
      if (next) edit(current => ({ ...current, entities: [...current.entities, extendBelt(current, current.entities.find(item => item.id === last.id) ?? last, side)!] }), next.id);
    }, { beltSide: side });
    if (side === opposite[flow]) {
      b.disabled = true;
      b.title = 'Un tapis ne revient pas sur lui-même';
    } else if (!extendBelt(room, last, side)) {
      b.disabled = true;
      b.title = 'Après une pente, le tapis repart tout droit';
    } else b.title = `Prolonger la ligne de 1,5 m vers ${RAMP_SIDES[side].label.toLowerCase()}${side === flow ? '' : ' (virage)'}`;
    return b;
  });
  section.append(choices('Prolonger vers', 'extend', sides));
  // Answer 704: a sloped piece straight on, up or down (30 cm per metre).
  const slopes = (['up', 'down'] as const).map(climb => {
    const b = choice(climb === 'up' ? 'Monter' : 'Descendre', '', false, () => {
      const next = extendBelt(room, last, flow, 1.5, climb);
      if (next) edit(current => ({ ...current, entities: [...current.entities, extendBelt(current, current.entities.find(item => item.id === last.id) ?? last, flow, 1.5, climb)!] }), next.id);
    }, { beltClimb: climb });
    const possible = extendBelt(room, last, flow, 1.5, climb);
    b.disabled = !possible;
    b.title = possible ? `Une pente de 1,5 m tout droit (${climb === 'up' ? '+' : '−'}${Math.round(possible.size[1] * 100)} cm)` : 'Le tapis est déjà au sol';
    return b;
  });
  section.append(choices('Pente', 'climb', slopes));
  section.append(beltLookRow(entity.mechanism as BeltStyle, style => edit(current => withLineStyle(current, entity, style), entity.id)));
  const { axis } = flowOf(entity);
  const length = el('input', { type: 'range', min: '0.3', max: '6', step: '0.1', value: String(entity.size[axis]) });
  length.setAttribute('aria-label', 'Longueur du tronçon');
  length.dataset.beltLength = '';
  const shown = el('output', {}, cm(entity.size[axis]));
  const stretched = (belt: Entity, value: number) => {
    // The start of the piece stays; its end moves.
    const { axis: along, sign } = flowOf(belt);
    const size: [number, number, number] = [...belt.size];
    const position: [number, number, number] = [...belt.position];
    const start = belt.position[along] - sign * belt.size[along] / 2;
    size[along] = Math.round(value * 1000) / 1000;
    position[along] = Math.round((start + sign * value / 2) * 1000) / 1000;
    return { ...belt, size, position };
  };
  length.oninput = () => { shown.textContent = cm(length.valueAsNumber); update(entity.id, belt => stretched(belt, length.valueAsNumber), true); };
  length.onchange = () => update(entity.id, belt => stretched(belt, length.valueAsNumber));
  section.append(el('label', { className: 'settings-slider form-param' }, 'Longueur', length, shown));
  // Lot TAPIS-1: its width too (across the way it carries), its middle kept.
  const across = 2 - axis as 0 | 2;
  const width = el('input', { type: 'range', min: '0.3', max: '2', step: '0.05', value: String(entity.size[across]) });
  width.setAttribute('aria-label', 'Largeur du tronçon');
  width.dataset.beltWidth = '';
  const wide = el('output', {}, cm(entity.size[across]));
  const widened = (belt: Entity, value: number) => {
    const size: [number, number, number] = [...belt.size];
    size[across] = Math.round(value * 1000) / 1000;
    return { ...belt, size };
  };
  width.oninput = () => { wide.textContent = cm(width.valueAsNumber); update(entity.id, belt => widened(belt, width.valueAsNumber), true); };
  width.onchange = () => update(entity.id, belt => widened(belt, width.valueAsNumber));
  section.append(el('label', { className: 'settings-slider form-param' }, 'Largeur', width, wide));
  const speed = el('input', { type: 'range', min: '0.1', max: '3', step: '0.1', value: String(Math.abs(mechanism.speed)) });
  speed.setAttribute('aria-label', 'Vitesse de la ligne');
  speed.dataset.beltSpeed = '';
  speed.onchange = () => edit(current => withLineSpeed(current, entity, { speed: speed.valueAsNumber }));
  section.append(el('label', { className: 'settings-slider form-param' }, 'Vitesse', speed));
  const reverse = el('button', { type: 'button', className: 'platform-choice' }, 'Inverser le sens');
  reverse.dataset.beltReverse = '';
  reverse.onclick = () => edit(current => withLineSpeed(current, entity, { reverse: true }));
  section.append(reverse);
  if (line.length > 1) {
    const led = line.slice(1).every(belt => belt.mechanism?.type === 'conveyor' && belt.mechanism.lead === line[0]!.id);
    section.append(commandRow(led, together => edit(current => withBeltLead(current, line.map(belt => belt.id), together), entity.id)));
  }
  return section;
}

/**
 * « Trou noir » (lot PF-2b, greg answer 728): how long R-01 is seen falling into this pit, the
 * level's time (Robot › En cas de chute) unless this pit has its own.
 */
export function pitSection(entity: Entity, update: Update, room?: Room): HTMLElement {
  const section = el('section', { className: 'form-settings platform-settings pit-settings' }, el('h3', {}, 'Trou noir'));
  section.dataset.formSettings = 'pit';
  const zone = entity.mechanism as { type: 'zone'; hold?: number };
  const level = room?.settings?.fallHold ?? 0.8;
  const own = zone.hold;
  const seconds = (value: number) => `${String(Math.round(value * 10) / 10).replace('.', ',')} s`;
  const write = (hold: number | undefined) => {
    let made: Entity | undefined;
    update(entity.id, item => {
      const { hold: _old, ...rest } = item.mechanism as { type: 'zone'; hold?: number };
      void _old;
      return (made = { ...item, mechanism: { ...rest, ...(hold === undefined ? {} : { hold }) } } as Entity);
    });
    if (made) section.replaceWith(pitSection(made, update, room));
  };
  section.append(choices('Chute vue', 'hold', [
    choice(`Du niveau (${seconds(level)})`, '', own === undefined, () => write(undefined), { pitHold: 'level' }),
    choice('Propre à ce trou', '', own !== undefined, () => write(own ?? level), { pitHold: 'own' }),
  ]));
  if (own !== undefined) {
    const range = el('input', { type: 'range', min: '0', max: '3', step: '0.1', value: String(own) });
    range.setAttribute('aria-label', 'Durée de la chute dans ce trou');
    range.dataset.pitHoldSeconds = '';
    const shown = el('output', {}, seconds(own));
    range.oninput = () => { shown.textContent = seconds(range.valueAsNumber); };
    range.onchange = () => write(range.valueAsNumber);
    section.append(el('label', { className: 'settings-slider form-param' }, 'Durée', range, shown));
  }
  section.append(el('p', { className: 'hint' }, 'R-01 tombe sous le noir, la caméra reste au-dessus, puis il repart (0 : aussitôt).'));
  // Its rule (PLATEFORMES-1, note 40): the level's, or a disconnection on a track's touch.
  const rule = (entity.mechanism as { fall?: 'checkpoint' | 'disconnect' }).fall;
  const levelRule = room?.settings?.fall === 'disconnect' ? 'déconnexion' : 'point de reprise';
  const writeRule = (fall: 'checkpoint' | 'disconnect' | undefined) => {
    let made: Entity | undefined;
    update(entity.id, item => {
      const { fall: _old, ...rest } = item.mechanism as { type: 'zone'; fall?: string };
      void _old;
      return (made = { ...item, mechanism: { ...rest, ...(fall ? { fall } : {}) } } as Entity);
    });
    if (made) section.replaceWith(pitSection(made, update, room));
  };
  section.append(choices('Ensuite', 'fall', [
    choice(`Du niveau (${levelRule})`, '', rule === undefined, () => writeRule(undefined), { pitFall: 'level' }),
    choice('Point de reprise', '', rule === 'checkpoint', () => writeRule('checkpoint'), { pitFall: 'checkpoint' }),
    choice('Déconnexion', '', rule === 'disconnect', () => writeRule('disconnect'), { pitFall: 'disconnect' }),
  ]));
  section.append(el('p', { className: 'hint' }, 'Déconnexion : dès qu’une chenille touche le trou, écran « HOST DISCONNECT », la tête se replie, R-01 repart du départ.'));
  return section;
}

/** A platform laid as part of a path (its card, or tied to another platform). */
export const isPathPart = (entity: Entity, room: Room) => entity.label.startsWith('Chemin') || pathLine(room, entity).length > 1;

/**
 * « Chemin » of a platform's sheet (lot PLATEFORMES-2, note 41): the path goes on from its last
 * point towards a side (level, a hop higher or lower), loses its last point, and says how each
 * part holds (brackets against a wall, else legs: chosen by itself).
 */
export function platformPathGroup(entity: Entity, room: Room | undefined, edit: RoomEdit | undefined): HTMLElement | undefined {
  if (!room || !edit || entity.route || !isPathPart(entity, room)) return undefined;
  const line = pathLine(room, entity);
  const points = pathPoints(line);
  const box = el('div', { className: 'platform-path' });
  box.dataset.platformPath = String(line.length);
  box.append(el('h4', {}, 'Chemin'));
  const walls = line.filter(item => holdsOn(item) === 'wall').length;
  box.append(el('p', { className: 'hint' }, `${points.length} points, ${line.length} partie${line.length > 1 ? 's' : ''} : ${walls ? `${walls} contre un mur (équerres), ` : ''}${line.length - walls} sur pieds. La liaison se choisit seule.`));
  // The last part gets chosen: the sheet shows the path as it is now.
  const lay = (next: readonly (readonly [number, number, number])[]) => {
    const made = withPathPoints(room, entity, next);
    const parts = pathLine(made, made.entities.find(item => item.id === line[0]!.id) ?? line[0]!);
    edit(current => withPathPoints(current, current.entities.find(item => item.id === entity.id) ?? entity, next), parts[parts.length - 1]?.id ?? line[0]!.id);
  };
  for (const [label, rise, name] of [['Prolonger vers', 0, 'level'], ['Plus haut (+30 cm)', PATH_RISE, 'up'], ['Plus bas (−30 cm)', -PATH_RISE, 'down']] as const) {
    const sides = (Object.keys(RAMP_SIDES) as RampSide[]).map(side => {
      const next = extendedPath(points, side, PATH_STEP, rise);
      const b = choice(RAMP_SIDES[side].label, arrow(side), false, () => { if (next) lay(next); }, { pathSide: side, pathRise: name });
      b.disabled = !next;
      b.title = next ? `Un point de plus, 1,5 m vers ${RAMP_SIDES[side].label.toLowerCase()}${rise ? (rise > 0 ? ', 30 cm plus haut' : ', 30 cm plus bas') : ''}` : points.length > MAX_PARTS ? `${MAX_PARTS} parties au plus` : 'Le chemin ne revient pas sur lui-même';
      return b;
    });
    box.append(choices(label, `path-${name}`, sides));
  }
  const remove = el('button', { type: 'button', className: 'secondary' }, 'Retirer le dernier point');
  remove.dataset.pathRemove = '';
  remove.disabled = points.length <= 2;
  remove.onclick = () => lay(points.slice(0, -1));
  box.append(remove);
  return box;
}
