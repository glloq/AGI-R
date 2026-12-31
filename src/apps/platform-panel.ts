import { isInteractive } from '../content/reaction-words';
import { wayTracing } from './way-tool';
import { ROUTE_POINTS, type Entity, type Room } from '../content/room';
import { ruleSources } from '../content/wiring-rules';
import { routeClipId, routeLeg } from '../content/route-clips';
import { firstPoints, mobileRobot, travelling } from '../content/mobile-robots';
import { carriable, carryPlaces, COURIER_GAP, COURIER_GAPS, COURIER_SPEEDS, NEW_COURIER, storeyWords, type Courier } from '../content/couriers';
import { reactionEntities } from '../content/reactions';
import { withFormChange } from '../content/forms';
import { platformChoice, PLATFORM_EDGES, PLATFORM_KINDS, PLATFORM_MOUNTS, PLATFORM_STYLES, PLATFORM_TINTS, railable, type PlatformMount } from '../geometry/platform';
import { againstWall, nearestWall, withCeilingRods } from '../content/platform-anchors';
import { rampsOf, withLinkedRamps } from '../content/platform-ramps';
import { platformFold, platformPathGroup, platformRampsGroup, type RoomEdit } from './ramp-panel';
import { PLATFORM_RAIL_PRESETS, railOf, railPreset, withRail, withRailRefit } from '../content/platform-rails';
import { barrierPicture } from './barrier-pictures';
import { presetSwatch } from './route-tool';
import { choiceFold } from './choice-fold';
import { el } from './dom';
import { JACK_ANGLE, JACK_ANGLE_STEP, JACK_DIALS, JACK_MODES, JACK_MOTION_LABELS, JACK_MOTIONS, JACK_PACES, JACK_PERIOD, reachedAngle, type JackDial, type Jacks } from '../content/jacks';

type Update = (id: string, change: (entity: Entity) => Entity, live?: boolean) => void;

const svg = (body: string) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">${body}</svg>`;

/** The forms, seen from above (steps and bridge from the side). */
const KINDS: Record<(typeof PLATFORM_KINDS)[number], { label: string; icon: string }> = {
  square: { label: 'Carrée', icon: '<rect x="4" y="4" width="16" height="16" rx="1"/>' },
  round: { label: 'Ronde', icon: '<circle cx="12" cy="12" r="8"/>' },
  l: { label: 'En L', icon: '<path d="M4 4h16v8h-8v8H4z"/>' },
  steps: { label: 'Marches', icon: '<path d="M3 20h18V5h-6v5h-6v5H3z"/>' },
  bridge: { label: 'Pont', icon: '<path d="M2 9h20v3H2zM5 12v8M19 12v8"/>' },
};
const STYLES: Record<(typeof PLATFORM_STYLES)[number], { label: string; colour: string; accent: string }> = {
  concrete: { label: 'Béton', colour: '#9a9fa3', accent: '#7d8287' },
  grating: { label: 'Caillebotis', colour: '#4a5259', accent: '#8a949c' },
  wood: { label: 'Bois', colour: '#a8743f', accent: '#6e4826' },
  crate: { label: 'Caisse', colour: '#c08a4c', accent: '#6f4a24' },
  industrial: { label: 'Industriel', colour: '#56616c', accent: '#e8b51e' },
};
const EDGES: Record<(typeof PLATFORM_EDGES)[number], { label: string; icon: string }> = {
  none: { label: 'Aucun', icon: '<path d="M3 15h18"/>' },
  rail: { label: 'Rambarde', icon: '<path d="M3 18h18M4 18V7h16v11M4 12h16"/>' },
  band: { label: 'Bande jaune', icon: '<path d="M3 15h18" stroke-width="3" stroke-dasharray="3 3"/>' },
};

/** How the deck holds (lot PF-1, docs/92), seen from the side. */
const MOUNTS: Record<PlatformMount, { label: string; icon: string; title: string }> = {
  block: { label: 'Bloc plein', icon: '<rect x="4" y="9" width="16" height="11"/><path d="M2 20h20"/>', title: 'Un bloc plein jusqu’au sol' },
  float: { label: 'Volante', icon: '<rect x="4" y="8" width="16" height="3"/><path d="M2 20h20" stroke-dasharray="2 2"/>', title: 'Rien dessous : elle flotte (on passe dessous)' },
  legs: { label: 'Pieds au sol', icon: '<rect x="4" y="7" width="16" height="3"/><path d="M6 10v10M18 10v10M2 20h20"/>', title: 'Sur des pieds jusqu’au sol' },
  wall: { label: 'Au mur', icon: '<rect x="4" y="8" width="13" height="3"/><path d="M20 3v18M17 11l3 5M8 11h9"/>', title: 'Sur des consoles, collée au mur le plus proche' },
  ceiling: { label: 'Au plafond', icon: '<rect x="4" y="14" width="16" height="3"/><path d="M2 4h20M6 4v10M18 4v10"/>', title: 'Suspendue au plafond par des tiges' },
  mast: { label: 'Mât central', icon: '<rect x="4" y="7" width="16" height="3"/><path d="M12 10v10M2 20h20" stroke-width="2.4"/>', title: 'Sur un seul mât, au milieu : l’axe d’un plateau tournant' },
};
const TINT_NAMES = ['Couleur du style', 'Gris clair', 'Bleu', 'Rouge', 'Vert', 'Jaune', 'Blanc'];
const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

/** Heights for a person's platform (lot PF-1): a step up to a floor above. */
const HUMAN_HEIGHTS = [
  { value: 0.9, label: '0,9 m', title: 'Quai, estrade haute (hauteur par défaut)' },
  { value: 1.5, label: '1,5 m', title: 'Mezzanine basse' },
  { value: 2.2, label: '2,2 m', title: 'Passerelle : on passe dessous' },
  { value: 3, label: '3 m', title: 'Un étage' },
];

/**
 * Heights that say what R-01 can do (terrain.ts): over a step, a plain jump, a charged jump, or
 * beyond its reach. One click sets the deck there.
 */
const HEIGHTS = [
  { value: 0.07, label: '7 cm', title: 'À pied : R-01 la franchit sans sauter' },
  { value: 0.12, label: '12 cm', title: 'Saut simple (un appui sur Espace)' },
  { value: 0.3, label: '30 cm', title: 'Saut simple (un appui sur Espace)' },
  { value: 0.48, label: '48 cm', title: 'Saut chargé (Espace tenu), à la limite' },
  { value: 0.8, label: '80 cm', title: 'Hors de portée d’un saut : seulement par une rampe, des marches ou un ascenseur' },
];

const cm = (metres: number) => metres >= 1 ? `${Math.round(metres * 100) / 100} m` : `${Math.round(metres * 100)} cm`;

/**
 * « Plateforme » of the inspector (lot P-0, docs/73): its size (heights that say what R-01 can
 * do), its form, style and edges in pictures. Every change rebuilds the shape and its collision
 * boxes; the jump aid follows.
 */
export function platformSection(entity: Entity, update: Update, room?: Room, edit?: RoomEdit, animate?: (clip: string) => void): HTMLElement {
  const form = entity.form!;
  const p = form.params;
  const choice = platformChoice(p);
  const human = choice.scale === 'human';
  const section = el('section', { className: 'form-settings platform-settings' }, el('h3', {}, human ? 'Plateforme humaine' : 'Plateforme robot'));
  section.dataset.formSettings = 'platform';
  section.dataset.platformScale = choice.scale;
  // The sheet redraws itself after a choice (pressed buttons, a railing refused round): the
  // inspector is not drawn again for a change of the same object.
  const change = (make: (item: Entity) => Entity, live = false) => {
    let next: Entity | undefined;
    // Its ramps (lot PF-4) follow it in the same step: the whole room is changed once.
    if (!live && edit && room && (rampsOf(room, entity.id).length || railOf(room, entity.id))) {
      let after: Room | undefined;
      edit(current => (after = withRailRefit(withLinkedRamps({ ...current, entities: current.entities.map(item => item.id === entity.id ? (next = make(item)) : item) }, entity.id), entity.id)), entity.id);
      if (next) section.replaceWith(platformSection(next, update, after ?? room, edit, animate));
      return;
    }
    update(entity.id, item => (next = make(item)), live);
    if (!live && next) section.replaceWith(platformSection(next, update, room, edit, animate));
  };
  // Hung from the ceiling, the rods follow the deck's height (lot PF-1).
  const refit = (item: Entity) => room && platformChoice(item.form!.params).mount === 'ceiling' ? withCeilingRods(room, item) : item;
  const set = (key: string, value: number, live = false) => change(item => refit(withFormChange(item, { param: [key, value] })), live);
  const group = (label: string, name: string, buttons: HTMLButtonElement[]) => {
    const row = el('div', { className: 'platform-choices', role: 'group' }, ...buttons);
    row.setAttribute('aria-label', label);
    row.dataset.platform = name;
    return el('div', { className: 'platform-group' }, el('span', { className: 'platform-label' }, label), row);
  };
  const choiceButton = (label: string, picture: string, pressed: boolean, click: () => void, extra: Record<string, string> = {}) => {
    const b = el('button', { type: 'button', className: 'platform-choice', title: label });
    b.innerHTML = `${picture}<span>${label}</span>`;
    b.setAttribute('aria-pressed', String(pressed));
    for (const [key, value] of Object.entries(extra)) b.dataset[key] = value;
    b.onclick = click;
    return b;
  };

  // Size: width and depth on sliders, the height by what the robot can do.
  for (const [key, label] of [['w', 'Longueur'], ['d', 'Largeur']] as const) {
    const value = p[key] ?? 1;
    const range = el('input', { type: 'range', min: '0.3', max: human ? '8' : '4', step: '0.05', value: String(value) });
    range.setAttribute('aria-label', label);
    range.dataset.formParam = key;
    const output = el('output', {}, cm(value));
    range.oninput = () => { output.textContent = cm(range.valueAsNumber); set(key, range.valueAsNumber, true); };
    range.onchange = () => set(key, range.valueAsNumber);
    section.append(el('label', { className: 'settings-slider form-param' }, label, range, output));
  }
  const height = p.h ?? 0.3;
  const steps = human ? HUMAN_HEIGHTS : HEIGHTS;
  const heights = steps.map(item => choiceButton(item.label, '', Math.abs(item.value - height) < 0.005, () => set('h', item.value), { platformHeight: String(item.value) }));
  for (const [index, b] of heights.entries()) b.title = steps[index]!.title;
  section.append(group(`Hauteur : ${cm(height)}`, 'height', heights));
  const range = el('input', { type: 'range', min: '0.02', max: human ? '4' : '2', step: '0.01', value: String(height) });
  range.setAttribute('aria-label', 'Hauteur libre');
  range.dataset.formParam = 'h';
  range.oninput = () => set('h', range.valueAsNumber, true);
  range.onchange = () => set('h', range.valueAsNumber);
  section.append(el('label', { className: 'settings-slider form-param' }, 'Autre hauteur', range));

  section.append(group('Forme', 'kind', PLATFORM_KINDS.map((kind, index) =>
    choiceButton(KINDS[kind].label, svg(KINDS[kind].icon), choice.kind === kind, () => set('kind', index), { platformKind: kind }))));
  const styles = group('Style', 'style', PLATFORM_STYLES.map((style, index) =>
    choiceButton(STYLES[style].label, `<span class="platform-swatch" style="background:${STYLES[style].colour};border-color:${STYLES[style].accent}"></span>`, choice.style === style, () => set('style', index), { platformStyle: style })));
  // A railing of the « Rambardes » tool stands in for the platform's own (its `edge` is then « none »).
  const worn = edit && room && choice.kind === 'square' ? railPreset(railOf(room, entity.id)) : undefined;
  /** Puts the tool's railing `preset` around it, or takes it off and gives the platform `edge`. */
  const wear = (preset: string | undefined, edge = 1) => {
    if (!edit) return;
    let next: Entity | undefined;
    let after: Room | undefined;
    edit(current => {
      const item = current.entities.find(other => other.id === entity.id)!;
      next = withFormChange(item, { param: ['edge', preset ? 0 : edge] });
      const placed = { ...current, entities: current.entities.map(other => other.id === entity.id ? next! : other) };
      return (after = withRail(placed, next, preset));
    }, entity.id);
    if (next) section.replaceWith(platformSection(next, update, after ?? room, edit, animate));
  };
  const railed = worn !== undefined || choice.edge === 'rail';
  const edges = PLATFORM_EDGES.map((edge, index) =>
    choiceButton(EDGES[edge].label, svg(EDGES[edge].icon), edge === 'rail' ? railed : !railed && choice.edge === edge,
      () => { if (worn === undefined) set('edge', index); else if (edge !== 'rail') wear(undefined, index); }, { platformEdge: edge }));
  if (!railable(choice.kind)) {
    edges[1]!.disabled = true;
    edges[1]!.title = 'Pas de rambarde autour d’une plateforme ronde';
  }
  section.append(group('Bords', 'edge', edges));
  // Lot PF-7 (answer 725): the railings of the « Rambardes » tool, on a square deck's free sides.
  // Offered once « Rambarde » is chosen: a bare deck does not list them.
  if (edit && room && choice.kind === 'square' && railed) {
    const looks = PLATFORM_RAIL_PRESETS.map(preset => choiceButton(preset.label, barrierPicture(preset.settings.kind, preset.settings.style, presetSwatch(preset)), worn === preset.id, () => wear(preset.id), { platformRail: preset.id }));
    const none = choiceButton('Intégrée', svg(EDGES.rail.icon), worn === undefined, () => wear(undefined), { platformRail: 'none' });
    section.append(group('Modèle de rambarde', 'rail', [none, ...looks]));
  }
  // Lot PF-1: what holds it (steps and bridge keep their own build), then its colour.
  if (choice.kind !== 'steps' && choice.kind !== 'bridge') {
    const wall = room ? nearestWall(room, entity) : undefined;
    const mounts = PLATFORM_MOUNTS.map((mount, index) => choiceButton(MOUNTS[mount].label, svg(MOUNTS[mount].icon), choice.mount === mount, () => change(item => {
      const next = withFormChange(item, { param: ['mount', index] });
      if (mount === 'wall' && room) return againstWall(room, next);
      return mount === 'ceiling' && room ? withCeilingRods(room, next) : next;
    }), { platformMount: mount }));
    for (const [index, b] of mounts.entries()) b.title = MOUNTS[PLATFORM_MOUNTS[index]!].title;
    if (!wall) {
      mounts[3]!.disabled = true;
      mounts[3]!.title = 'Aucun mur en face de la plateforme à sa hauteur';
    }
    section.append(group('Liaison', 'mount', mounts));
    if (choice.mount === 'ceiling') {
      const up = p.up ?? 1;
      const rods = el('input', { type: 'range', min: '0.05', max: '8', step: '0.05', value: String(up) });
      rods.setAttribute('aria-label', 'Suspentes');
      rods.dataset.formParam = 'up';
      const output = el('output', {}, cm(up));
      rods.oninput = () => { output.textContent = cm(rods.valueAsNumber); change(item => withFormChange(item, { param: ['up', rods.valueAsNumber] }), true); };
      rods.onchange = () => change(item => withFormChange(item, { param: ['up', rods.valueAsNumber] }));
      section.append(el('label', { className: 'settings-slider form-param' }, 'Suspentes', rods, output));
    }
  }
  const tints = group('Couleur', 'tint', PLATFORM_TINTS.map((tint, index) => {
    const colour = tint === undefined ? STYLES[choice.style].colour : hex(tint);
    return choiceButton(TINT_NAMES[index]!, `<span class="platform-swatch" style="background:${colour}${tint === undefined ? `;border-color:${STYLES[choice.style].accent}` : ''}"></span>`, choice.tint === index, () => set('tint', index), { platformTint: String(index) });
  }));
  section.append(choiceFold('platform-look', 'Style et couleur', `${STYLES[choice.style].label}${choice.tint ? `, ${TINT_NAMES[choice.tint]!.toLowerCase()}` : ''}`, styles, tints));
  section.append(el('p', { className: 'hint' }, choice.edge === 'rail'
    ? `La rambarde (${human ? '1 m' : '50 cm'}) arrête R-01 ; l’avant reste ouvert pour monter.`
    : 'Collisions : le plateau (et ses marches ou ses pieds), sans les détails du style.'));
  const redraw = (next: Entity) => section.replaceWith(platformSection(next, update, room, edit, animate));
  const ramps = platformRampsGroup(entity, room, edit);
  if (ramps) section.append(ramps);
  const path = platformPathGroup(entity, room, edit);
  if (path) section.append(path);
  // On jacks (docs/195) it stays a square floating deck: the settings that would undo them wait for « Aucun ».
  if (entity.jacks) {
    const held = 'Retirez d’abord les vérins (« Aucun »)';
    for (const b of section.querySelectorAll<HTMLButtonElement>('[data-platform-kind]:not([data-platform-kind="square"]), [data-platform-mount]:not([data-platform-mount="float"]), [data-platform-edge="rail"]')) {
      b.disabled = true;
      b.title = held;
    }
  } else section.append(movementSection(entity, update, room, redraw, animate, true), trapSection(entity, update, room, redraw), springSection(entity, update, redraw));
  section.append(...(choice.kind === 'square' ? [jackSection(entity, update, room, redraw)] : []), ...(choice.kind === 'round' ? [spinSection(entity, update, redraw)] : []));
  return section;
}

type Route = NonNullable<Entity['route']>;

/** Drops the settings of points left empty (the defaults then apply), and the list when none is left. */
function withoutLegs(route: Route): Route {
  const legs = route.legs?.slice(0, route.points.length).map(leg => ({ ...(leg.speed !== undefined ? { speed: leg.speed } : {}), ...(leg.wait !== undefined ? { wait: leg.wait } : {}), ...(leg.on !== undefined ? { on: leg.on } : {}), ...(leg.play !== undefined ? { play: leg.play } : {}) }));
  const bare = (leg: NonNullable<Route['legs']>[number]) => leg.speed === undefined && leg.wait === undefined && leg.on === undefined && leg.play === undefined;
  const { legs: _legs, ...rest } = route;
  void _legs;
  if (!legs?.some(leg => !bare(leg))) return rest;
  while (legs.length && bare(legs[legs.length - 1]!)) legs.pop();
  return { ...rest, legs };
}
/** « Réglages point par point », left open by the author from one change to the next. */
let pointsOpen = false;
type Move = 'none' | Route['mode'];
const MOVES: Record<Move, { label: string; icon: string; title: string }> = {
  none: { label: 'Fixe', icon: '<rect x="4" y="9" width="16" height="6"/>', title: 'La plateforme reste en place' },
  cycle: { label: 'Seule', icon: '<rect x="2" y="13" width="8" height="4"/><path d="M12 15h9M18 12l3 3-3 3"/>', title: 'Va et vient toute seule entre ses points, sans fin' },
  signal: { label: 'Sur signal', icon: '<rect x="2" y="13" width="8" height="4"/><path d="M15 4v6M12 7h6M15 14v6"/>', title: 'Va au dernier point tant qu’un bouton, un levier ou une plaque est actif, revient sinon' },
  auto: { label: 'R-01 dessus', icon: '<rect x="2" y="15" width="10" height="3"/><rect x="4" y="9" width="5" height="5"/><path d="M15 16h6M18 13l3 3-3 3"/>', title: 'Part quand R-01 monte dessus, revient après son départ' },
};
/** The same choices in a mobile robot's words (lot ROBOTS-1). */
const ROBOT_MOVES: Partial<Record<Move, { label: string; title: string }>> = {
  none: { label: 'À l’arrêt', title: 'Le robot reste en place' },
  cycle: { label: 'Tout seul', title: 'Suit ses points sans fin : il tourne vers le suivant, accélère, freine, et revient de face' },
  signal: { label: 'Sur signal', title: 'Va au dernier point tant qu’un bouton, un levier ou une plaque est actif, revient en marche arrière sinon' },
  auto: { label: 'R-01 dessus', title: 'Part quand R-01 monte dessus, revient en marche arrière après son départ' },
};
/** Longest way round a robot gets when it is asked to (m). */
const DETOUR = 4;
const metres = (value: number) => `${String(Math.round(value * 100) / 100).replace('.', ',')} m`;

/**
 * « Mouvement » of a platform (lot P-2, docs/73): fixed, or moving through several points, by
 * itself, on a signal, or when R-01 stands on it. The points are offsets from its place, drawn in
 * blue in the view; the engine plays them as a clip (`route-clips.ts`) that carries R-01.
 */
export function movementSection(entity: Entity, update: Update, room: Room | undefined, redraw: (next: Entity) => void, animate?: (clip: string) => void, folded = false): HTMLElement {
  const route = entity.route;
  const robot = mobileRobot(entity);
  const box = platformFold('platform-movement', robot ? 'Déplacement' : 'Mouvement', !folded || Boolean(route));
  box.dataset.platformMovement = route?.mode ?? 'none';
  const write = (change: (current: Route | undefined) => Route | undefined, live = false) => {
    let next: Entity | undefined;
    update(entity.id, item => {
      const value = change(item.route);
      // A moving platform is never a trap too (room.ts): choosing a movement drops the trap.
      const { route: _old, trap: _trap, ...kept } = item;
      void _old;
      const rest = robot && value ? travelling(kept) : kept;
      return (next = value ? { ...rest, route: value } : { ...rest, ...(_trap ? { trap: _trap } : {}) });
    }, live);
    if (!live && next) redraw(next);
  };
  const sources = signalSources(entity, room);
  // A robot that carries nobody has no « R-01 dessus » (kept when a room already says so).
  const moves = (Object.keys(MOVES) as Move[]).filter(move => move !== 'auto' || !robot || robot.rides || route?.mode === 'auto');
  const buttons = moves.map(move => {
    const { icon, label, title } = { ...MOVES[move], ...(robot ? ROBOT_MOVES[move] : {}) };
    const b = el('button', { type: 'button', className: 'platform-choice', title });
    b.innerHTML = `${svg(icon)}<span>${label}</span>`;
    b.dataset.platformMove = move;
    b.setAttribute('aria-pressed', String((route?.mode ?? 'none') === move));
    if (move === 'signal' && !sources.length) {
      b.disabled = true;
      b.title = 'Posez d’abord un bouton, un levier ou une plaque dans le niveau';
    }
    b.onclick = () => write(current => move === 'none' ? undefined : {
      points: current?.points ?? (robot ? firstPoints(entity, robot) : [[2, 0, 0]]), speed: current?.speed ?? robot?.speed ?? 0.6, dwell: current?.dwell ?? 1.5, mode: move,
      ...(current?.legs ? { legs: current.legs } : {}),
      ...(current?.around ? { around: current.around } : {}),
      ...(current?.play ? { play: current.play } : {}),
      ...(current?.move ? { move: current.move } : {}),
      ...(move === 'cycle' && current?.closed ? { closed: true as const } : {}),
      ...(move === 'signal' ? { on: current?.on && sources.some(source => source.entity === current.on) ? current.on : sources[0]!.entity! } : {}),
    });
    return b;
  });
  const row = el('div', { className: 'platform-choices', role: 'group' }, ...buttons);
  row.setAttribute('aria-label', 'Mouvement');
  row.dataset.platform = 'move';
  box.append(row);
  // Lot TRAJETS-1 (greg 2026-12-23): the way clicked in the view, the first thing offered; « Animer » has no such view.
  const trace = el('button', { type: 'button', className: 'platform-choice platform-trace' }, route ? 'Retracer le trajet' : 'Tracer le trajet');
  trace.dataset.routeTrace = entity.id;
  trace.title = 'Un clic par point dans la vue ; Page↑ Page↓ pour la hauteur, Entrée pour finir, Échap pour annuler';
  trace.onclick = () => wayTracing.start?.(entity.id);
  const traceable = animate !== undefined && wayTracing.start !== undefined;
  if (traceable) box.append(trace);
  if (robot && !route) {
    if (entity.mechanism || entity.grippable) box.append(el('p', { className: 'hint' }, 'Dès qu’il se déplace seul, il ne se pousse plus et ne se prend plus.'));
    return box;
  }
  if (!route) return box;
  // Lot PF-5 (answers 705, 729): the same route in « Animer », its points editable there too.
  if (animate) {
    const open = el('button', { type: 'button', className: 'platform-choice platform-animate' }, 'Ouvrir dans Animer');
    open.dataset.platformAnimate = entity.id;
    open.title = 'Voir et régler ce trajet dans l’atelier « Animer », avec les autres animations du niveau';
    open.onclick = () => animate(routeClipId(entity.id));
    box.append(open);
  }

  if (route.mode === 'signal') {
    const select = el('select', {}, ...sources.map(source => {
      const option = el('option', { value: source.entity! }, source.subject);
      option.selected = source.entity === route.on;
      return option;
    }));
    select.setAttribute('aria-label', 'Objet qui commande');
    select.dataset.routeOn = '';
    select.onchange = () => write(current => current && { ...current, on: select.value });
    box.append(el('label', { className: 'settings-slider' }, 'Objet qui commande', select));
  }

  // The points, offsets from its place: one line each, x (gauche-droite), y (hauteur), z (avant-arrière).
  // Each point's figures wait in a fold (TRAJETS-1): the points are dragged in the view.
  const list = el('ol', { className: 'platform-points' });
  const figures = platformFold('platform-figures', `Réglages point par point (${route.points.length})`, pointsOpen || !traceable);
  figures.title = 'Position exacte, vitesse et attente à chaque point';
  figures.dataset.routePoints = String(route.points.length);
  figures.addEventListener('toggle', () => { if (traceable) pointsOpen = (figures as HTMLDetailsElement).open; });
  route.points.forEach((point, index) => {
    const fields = (['x', 'y', 'z'] as const).map((axis, k) => {
      const input = el('input', { type: 'number', step: '0.1', min: k === 1 ? '-10' : '-20', max: k === 1 ? '10' : '20', value: String(point[k]) });
      input.setAttribute('aria-label', `Point ${index + 1}, ${axis === 'y' ? 'hauteur' : axis}`);
      input.dataset.routePoint = `${index}:${axis}`;
      input.onchange = () => {
        const value = Math.max(k === 1 ? -10 : -20, Math.min(k === 1 ? 10 : 20, Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : 0));
        write(current => current && { ...current, points: current.points.map((item, at) => at === index ? item.map((old, axisIndex) => axisIndex === k ? value : old) as [number, number, number] : item) });
      };
      return el('label', {}, axis === 'y' ? 'haut' : axis, input);
    });
    const remove = el('button', { type: 'button', className: 'platform-point-remove', title: 'Retirer ce point' }, '×');
    remove.dataset.routeRemove = String(index);
    remove.disabled = route.points.length === 1;
    remove.onclick = () => write(current => current && withoutLegs({ ...current, points: current.points.filter((_, at) => at !== index), ...(current.legs ? { legs: current.legs.filter((_, at) => at !== index) } : {}) }));
    // Its speed to get there and its wait there (greg answer 210): empty, the defaults below.
    const leg = route.legs?.[index];
    const fallback = routeLeg({ ...route, legs: undefined }, index);
    const legField = (key: 'speed' | 'wait', label: string, unit: string, min: number, max: number, step: number) => {
      const input = el('input', { type: 'number', step: String(step), min: String(min), max: String(max), value: leg?.[key] === undefined ? '' : String(leg[key]), placeholder: String(fallback[key]).replace('.', ',') });
      input.setAttribute('aria-label', `Point ${index + 1}, ${label}`);
      input.dataset.routeLeg = `${index}:${key}`;
      input.onchange = () => write(current => {
        if (!current) return current;
        const value = input.value === '' || !Number.isFinite(input.valueAsNumber) ? undefined : Math.max(min, Math.min(max, input.valueAsNumber));
        const legs = current.points.map((_, at) => ({ ...current.legs?.[at] }));
        if (value === undefined) delete legs[index]![key];
        else legs[index]![key] = value;
        return withoutLegs({ ...current, legs });
      });
      return el('label', {}, label, input, unit);
    };
    list.append(el('li', {}, el('span', { className: 'platform-label' }, `Point ${index + 1}`), ...fields, remove));
    list.append(el('li', { className: 'platform-leg' }, legField('speed', 'vitesse', 'm/s', 0.1, 3, 0.1), legField('wait', 'attente', 's', 0, 30, 0.5)));
    // Lot USINE-1 (docs/161): it stays at this point until something says yes (an arm that is done, a zone, a switch).
    if (robot && (sources.length || leg?.on)) {
      const until = el('select', {}, el('option', { value: '' }, 'Rien'), ...sources.map(source => {
        const option = el('option', { value: source.entity! }, source.subject);
        option.selected = source.entity === leg?.on;
        return option;
      }));
      until.setAttribute('aria-label', `Point ${index + 1}, attend`);
      until.title = 'Il ne repart de ce point que lorsque cet objet est actif : un bras qui a fini, une zone, un bouton';
      until.dataset.routeUntil = String(index);
      until.onchange = () => write(current => {
        if (!current) return current;
        const legs = current.points.map((_, at) => ({ ...current.legs?.[at] }));
        if (until.value) legs[index]!.on = until.value;
        else delete legs[index]!.on;
        return withoutLegs({ ...current, legs });
      });
      list.append(el('li', { className: 'platform-leg' }, el('label', {}, 'attend', until)));
    }
  });
  const add = el('button', { type: 'button', className: 'platform-point-add' }, '+ Point');
  add.dataset.routeAdd = '';
  add.disabled = route.points.length >= ROUTE_POINTS;
  add.title = add.disabled ? `${ROUTE_POINTS} points au plus` : 'Ajoute un point plus loin, dans le prolongement du dernier';
  add.onclick = () => write(current => {
    if (!current) return current;
    const last = current.points[current.points.length - 1]!;
    const before = current.points.length > 1 ? current.points[current.points.length - 2]! : [0, 0, 0];
    const step = last.map((value, k) => value - before[k]!);
    const flat = Math.hypot(step[0]!, step[2]!) < 0.05 ? [1, 0, 0] : step;
    const next = last.map((value, k) => Math.max(k === 1 ? -10 : -20, Math.min(k === 1 ? 10 : 20, Math.round((value + flat[k]!) * 100) / 100))) as [number, number, number];
    return { ...current, points: [...current.points, next] };
  });
  box.append(el('p', { className: 'hint' }, robot
    ? `Tirez un point bleu dans la vue ou une de ses flèches X, Y, Z (Maj : en hauteur), un « + » pour en ajouter un, Suppr pour le retirer. Il s’arrête devant R-01 ou une caisse.${mobileRobot(entity)?.flies ? '' : ' Une rampe ou un escalier sur son chemin : il le monte, puis roule à l’étage.'}`
    : 'Tirez un point bleu dans la vue ou une de ses flèches X, Y, Z (Maj : en hauteur), un « + » pour en ajouter un, Suppr pour le retirer.'), add);
  figures.append(el('p', { className: 'hint' }, 'En mètres depuis sa place : x gauche-droite, haut, z avant-arrière. Vitesse et attente vides : celles du trajet.'), list);

  const slider = (label: string, key: 'speed' | 'dwell' | 'around', min: number, max: number, step: number, show: (value: number) => string) => {
    const range = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(route[key] ?? 0) });
    range.setAttribute('aria-label', label);
    range.dataset.route = key;
    const output = el('output', {}, show(route[key] ?? 0));
    range.oninput = () => { output.textContent = show(range.valueAsNumber); write(current => current && { ...current, [key]: range.valueAsNumber }, true); };
    range.onchange = () => write(current => current && { ...current, [key]: range.valueAsNumber });
    box.append(el('label', { className: 'settings-slider form-param' }, label, range, output));
  };
  slider('Vitesse par défaut', 'speed', 0.1, 3, 0.05, value => `${metres(value)}/s`);
  if (route.mode !== 'signal') slider(route.mode === 'auto' ? 'Attente avant retour' : 'Attente au départ', 'dwell', 0, 10, 0.5, value => `${String(value).replace('.', ',')} s`);
  if (route.mode === 'cycle') {
    const loop = el('input', { type: 'checkbox' });
    loop.checked = route.closed === true;
    loop.dataset.routeClosed = '';
    loop.onchange = () => write(current => {
      if (!current) return current;
      const { closed: _closed, ...rest } = current;
      void _closed;
      return loop.checked ? { ...rest, closed: true } : rest;
    });
    box.append(el('label', { className: 'settings-check' }, loop, 'Circuit : revient au départ par les points, sans faire demi-tour'));
  }
  // ROBOTS-2 (docs/217): round what bars its way, or waiting before it.
  if (robot) {
    const round = el('input', { type: 'checkbox' });
    round.checked = route.around !== undefined;
    round.dataset.routeAround = '';
    round.onchange = () => write(current => {
      if (!current) return current;
      const { around: _around, ...rest } = current;
      void _around;
      return round.checked ? { ...rest, around: DETOUR } : rest;
    });
    const label = el('label', { className: 'settings-check' }, round, 'Contourne ce qui lui barre le chemin');
    label.title = 'Arrêté devant R-01 ou une caisse, il cherche un passage et reprend son trajet plus loin, sans sauter un point où il attend';
    box.append(label);
    if (route.around !== undefined) slider('Détour au plus', 'around', 1, 10, 0.5, metres);
  }
  // Then what few routes need: each point's figures.
  box.append(figures);
  return box;
}

/**
 * What may command a platform: the yes/no outputs of the other objects of the room, the nearest
 * control or plate first (docs/200): the first one is taken, and a door elsewhere was.
 */
function signalSources(entity: Entity, room: Room | undefined) {
  if (!room) return [];
  const found = ruleSources(room).filter(source => source.type === 'boolean' && source.entity !== undefined && source.entity !== entity.id && !source.key.startsWith('@'));
  const objects = new Map(room.entities.map(item => [item.id, item]));
  const rank = (id: string) => {
    const item = objects.get(id)!;
    return item.structure ? 2 : isInteractive(item) || ['plate', 'weight-plate'].includes(item.mechanism?.type ?? '') ? 0 : 1;
  };
  const away = (id: string) => Math.hypot(...objects.get(id)!.position.map((value, axis) => value - entity.position[axis]!));
  return found.sort((a, b) => rank(a.entity!) - rank(b.entity!) || away(a.entity!) - away(b.entity!));
}

/** What sends a number: a step button, a selector… */
function numberSources(entity: Entity, room: Room | undefined) {
  return room ? ruleSources(room).filter(source => source.type === 'number' && source.entity !== undefined && source.entity !== entity.id && !source.key.startsWith('@')) : [];
}

/** Mechanisms a mobile robot may drop to travel: pushed, or taken in hand. */
const HANDLED = ['push-block', 'item'];

/**
 * « Déplacement » of a mobile robot of the kit (lot ROBOTS-1, docs/133): the moving platforms'
 * own route, in its words; undefined for any other object, or one with a mechanism to keep.
 */
export function robotSection(entity: Entity, update: Update, room?: Room, animate?: (clip: string) => void): HTMLElement | undefined {
  if (!mobileRobot(entity) || entity.mount || (entity.mechanism && !HANDLED.includes(entity.mechanism.type))) return undefined;
  const section = el('section', { className: 'form-settings platform-settings' }, el('h3', {}, 'Robot mobile'));
  section.dataset.mobileRobot = entity.model!;
  const redraw = (next: Entity) => section.replaceWith(robotSection(next, update, room, animate) ?? '');
  section.append(movementSection(entity, update, room, redraw, animate), courierFold(entity, update, room, redraw));
  return section;
}

type Task = 'none' | 'follow' | 'carry' | 'ask';
const TASKS: Record<Task, { label: string; icon: string; title: string }> = {
  none: { label: 'Rien', icon: '<rect x="5" y="9" width="14" height="7" rx="1"/>', title: 'Ni l’un ni l’autre : il fait son trajet, ou reste en place' },
  follow: { label: 'Suit R-01', icon: '<circle cx="18" cy="12" r="3"/><rect x="2" y="9" width="7" height="6"/><path d="M11 12h2"/>', title: 'Dès le début, il accompagne R-01, contourne ce qui gêne et s’arrête près de lui' },
  carry: { label: 'Porte une caisse', icon: '<rect x="3" y="14" width="18" height="5"/><rect x="8" y="6" width="8" height="8"/>', title: 'Dès le début, il va chercher une caisse et la dépose où vous le dites' },
  ask: { label: 'Sur demande', icon: '<rect x="3" y="13" width="9" height="6"/><path d="M14 4h7v6h-4l-3 2z"/>', title: 'Il attend qu’une réaction d’Orchestrer lui dise de suivre ou de porter' },
};

/** « Suivre et porter » of a mobile robot (lot ROBOTS-3, docs/229): what it does from the start; Orchestrer gives it the other orders. `places`: what it carries, and where, too. */
export function courierFold(entity: Entity, update: Update, room: Room | undefined, redraw: (next: Entity) => void, places = true): HTMLElement {
  const { courier } = entity;
  const task: Task = !courier ? 'none' : courier.start ?? 'ask';
  const box = platformFold('platform-movement', 'Suivre et porter', Boolean(courier));
  box.dataset.robotCourier = task;
  const write = (change: (current: Courier) => Courier | undefined, live = false) => {
    let next: Entity | undefined;
    update(entity.id, item => {
      const { courier: old, ...kept } = item, value = change(old ?? { gap: NEW_COURIER.gap, speed: item.route?.speed ?? NEW_COURIER.speed });
      return (next = value ? { ...travelling(kept), courier: value } : kept);
    }, live);
    if (!live && next) redraw(next);
  };
  const crates = room ? carriable(entity, room.entities) : [];
  const asked = room?.reactions?.some(reaction => reactionEntities(reaction).has(entity.id)
    && /"(on|do)":"courier"/.test(JSON.stringify(reaction)));
  const row = el('div', { className: 'platform-choices', role: 'group' }, ...(Object.keys(TASKS) as Task[]).map(key => {
    const { label, icon, title } = TASKS[key];
    const b = el('button', { type: 'button', className: 'platform-choice', title });
    b.innerHTML = `${svg(icon)}<span>${label}</span>`;
    b.dataset.courierTask = key;
    b.setAttribute('aria-pressed', String(task === key));
    if (key === 'none' && courier && asked) { b.disabled = true; b.title = 'Des réactions l’utilisent : retirez-les d’abord dans Orchestrer'; }
    if (key === 'carry' && !crates.length) {
      b.disabled = true;
      b.title = mobileRobot(entity)!.load ? 'Posez d’abord dans le niveau une caisse assez petite et légère pour lui' : 'Ce robot est trop petit pour porter une caisse';
    }
    b.onclick = () => write(({ start: _start, ...rest }) => {
      void _start;
      return key === 'none' ? undefined : key === 'follow' ? { start: 'follow', ...rest } : key === 'ask' ? rest : { start: 'carry', ...rest, load: rest.load ?? crates[0]!.id };
    });
    return b;
  }));
  row.setAttribute('aria-label', 'Suivre et porter');
  row.dataset.platform = 'courier';
  box.append(row);
  if (!courier) return box;
  const slider = (label: string, key: 'gap' | 'speed', [min, max]: readonly [number, number], value: number, unit: string) => {
    const range = el('input', { type: 'range', min: String(min), max: String(max), step: '0.1', value: String(value) });
    range.setAttribute('aria-label', label);
    range.dataset.courier = key;
    const output = el('output', {}, `${metres(value)}${unit}`);
    range.oninput = () => { output.textContent = `${metres(range.valueAsNumber)}${unit}`; write(current => ({ ...current, [key]: range.valueAsNumber }), true); };
    range.onchange = () => write(current => ({ ...current, [key]: range.valueAsNumber }));
    box.append(el('label', { className: 'settings-slider form-param' }, label, range, output));
  };
  if (task !== 'carry') slider('S’arrête à', 'gap', COURIER_GAPS, courier.gap ?? COURIER_GAP, '');
  slider('Vitesse', 'speed', COURIER_SPEEDS, courier.speed ?? entity.route?.speed ?? mobileRobot(entity)!.speed, '/s');
  if (!places) return box;
  const pick = (label: string, key: 'load' | 'to', options: readonly (readonly [string, string])[]) => {
    const select = el('select', {}, ...options.map(([value, text]) => {
      const option = el('option', { value }, text);
      option.selected = value === (courier[key] ?? '');
      return option;
    }));
    select.setAttribute('aria-label', label);
    select.dataset.courier = key;
    select.onchange = () => write(current => {
      const { [key]: old, ...rest } = current;
      // Its own place goes with the crate; without a crate there is nothing to put down.
      if (key === 'load') {
        const { to, ...bare } = rest as Courier;
        const place = to !== undefined && to === old ? select.value : to;
        return { ...bare, ...(select.value ? { load: select.value, ...(place ? { to: place } : {}) } : {}) };
      }
      return { ...rest, ...(select.value ? { to: select.value } : {}) };
    });
    box.append(el('label', { className: 'settings-slider' }, label, select));
  };
  if (room && (crates.length || courier.load)) {
    pick('Caisse', 'load', [...(task === 'carry' ? [] : [['', 'Aucune'] as const]), ...crates.map(item => [item.id, item.label] as const)]);
    if (courier.load) pick('La dépose', 'to', [['', 'nulle part : la garde sur lui'], ...carryPlaces(entity.id, courier.load, room.entities)]);
  }
  if (room) {
    const storeys = el('p', { className: 'hint' }, `Étages : ${storeyWords(entity, room.entities)}.`);
    storeys.dataset.courier = 'storeys';
    box.append(storeys);
  }
  box.append(el('p', { className: 'hint' }, task === 'ask' ? 'Dans Orchestrer, « Faire » › ce robot : suivre R-01, rester, porter une caisse, la poser, revenir.'
    : 'Dans Orchestrer : lui donner un autre ordre, ou réagir quand il rejoint R-01 ou dépose la caisse.'));
  return box;
}

type Trap = NonNullable<Entity['trap']>;
type TrapChoice = 'none' | Trap['kind'];
const TRAPS: Record<TrapChoice, { label: string; icon: string; title: string }> = {
  none: { label: 'Aucun', icon: '<rect x="4" y="9" width="16" height="6"/>', title: 'Une plateforme sûre' },
  collapse: { label: 'S’effondre', icon: '<path d="M3 8h7l-1 3M14 8h7M12 13l-2 7M17 12l1 8"/>', title: 'Tremble puis tombe quand R-01 reste dessus, revient toute seule' },
  signal: { label: 'Sur signal', icon: '<rect x="2" y="13" width="9" height="4" stroke-dasharray="2 2"/><path d="M16 4v6M13 7h6"/>', title: 'Disparaît tant qu’un bouton, un levier ou une plaque est actif, revient sinon' },
  appear: { label: 'Apparaît', icon: '<rect x="2" y="13" width="9" height="4"/><path d="M6 11V5M3 8l3-3 3 3M16 4v6M13 7h6"/>', title: 'N’est là que tant qu’un bouton, un levier ou une plaque est actif' },
};

/**
 * « Piège » of a platform (lot P-3, docs/73, greg answers 131, 133): it collapses under R-01 after
 * a few seconds and comes back by itself, or falls away on a signal. Under it, a « Trou noir »
 * makes the fall count (back to the last safe place, or « déconnexion », in the robot's settings).
 */
/** Springboard heights (lot P-4, greg answer 134): 0,5 / 1 / 1,5 m, whatever R-01's own jump. */
const SPRINGS = [0.5, 1, 1.5] as const;

/**
 * « Tremplin » (lot P-4): R-01 on the top is thrown up the chosen height. On a parametric
 * platform under « Piège », and alone for a springboard of the catalogue (a plain block).
 */
export function springSection(entity: Entity, update: Update, redraw?: (next: Entity) => void): HTMLElement {
  // Alone (a springboard of the catalogue) or set: open ; an unused option of a platform: folded.
  const box = platformFold('platform-movement platform-spring', 'Tremplin', Boolean(entity.spring) || !entity.form);
  box.dataset.platformSpring = entity.spring ? String(entity.spring.height) : 'none';
  if (entity.route || entity.trap) {
    box.append(el('p', { className: 'hint' }, 'Un tremplin ne bouge pas : choisissez « Fixe » et aucun piège pour en faire un.'));
    return box;
  }
  const again = redraw ?? ((next: Entity) => box.replaceWith(springSection(next, update)));
  const write = (height: number | undefined) => {
    let next: Entity | undefined;
    update(entity.id, item => {
      const { spring: _old, ...rest } = item;
      void _old;
      return (next = height === undefined ? rest : { ...rest, spring: { height } });
    });
    if (next) again(next);
  };
  const button = (label: string, height: number | undefined) => {
    const b = el('button', { type: 'button', className: 'platform-choice', title: height === undefined ? 'Pas un tremplin' : `R-01 dessus est lancé à ${label}` });
    b.textContent = label;
    b.dataset.springHeight = height === undefined ? 'none' : String(height);
    b.setAttribute('aria-pressed', String(height === undefined ? !entity.spring : Math.abs((entity.spring?.height ?? -1) - height) < 0.005));
    b.onclick = () => write(height);
    return b;
  };
  const row = el('div', { className: 'platform-choices', role: 'group' }, button('Aucun', undefined), ...SPRINGS.map(height => button(`${String(height).replace('.', ',')} m`, height)));
  row.setAttribute('aria-label', 'Tremplin');
  box.append(row, el('p', { className: 'hint' }, entity.spring
    ? 'R-01 qui monte dessus est lancé en l’air ; en roulant pendant le saut, il retombe plus loin.'
    : 'Choisissez une hauteur pour qu’il lance R-01 en l’air.'));
  return box;
}

/** Turntable speeds (degrees a second): a full turn in 24, 12 or 6 seconds. */
const SPINS = [['Lent', 15], ['Moyen', 30], ['Rapide', 60]] as const;

/** « Plateau tournant » of a round platform: it turns on itself and takes R-01 round. */
function spinSection(entity: Entity, update: Update, redraw: (next: Entity) => void): HTMLElement {
  const box = platformFold('platform-movement platform-spin', 'Plateau tournant', Boolean(entity.spin));
  box.dataset.platformSpin = String(entity.spin ?? 0);
  if (entity.route || entity.trap || entity.spring) {
    box.append(el('p', { className: 'hint' }, 'Un plateau tournant reste sur place : ni trajet, ni piège, ni tremplin.'));
    return box;
  }
  const write = (spin: number) => {
    let next: Entity | undefined;
    update(entity.id, item => {
      const { spin: _old, ...rest } = item;
      void _old;
      return (next = spin ? { ...rest, spin } : rest);
    });
    if (next) redraw(next);
  };
  const way = (entity.spin ?? 1) < 0 ? -1 : 1;
  const button = (label: string, spin: number, pressed: boolean) => {
    const b = el('button', { type: 'button', className: 'platform-choice' }, label);
    b.dataset.spin = String(spin);
    b.setAttribute('aria-pressed', String(pressed));
    b.onclick = () => write(spin);
    return b;
  };
  const speeds = el('div', { className: 'platform-choices', role: 'group' }, button('Fixe', 0, !entity.spin), ...SPINS.map(([label, speed]) => button(label, speed * way, Math.abs(entity.spin ?? 0) === speed)));
  speeds.setAttribute('aria-label', 'Vitesse du plateau');
  box.append(speeds);
  if (entity.spin) {
    const speed = Math.abs(entity.spin);
    const ways = el('div', { className: 'platform-choices', role: 'group' }, button('Vers la gauche', speed, way > 0), button('Vers la droite', -speed, way < 0));
    ways.setAttribute('aria-label', 'Sens du plateau');
    box.append(ways);
  }
  box.append(el('p', { className: 'hint' }, entity.spin ? `Un tour en ${Math.round(360 / Math.abs(entity.spin))} s ; R-01 posé dessus tourne avec lui.` : 'Choisissez une vitesse : R-01 posé dessus tournera avec le plateau.'));
  return box;
}

const JACK_MODE_LABELS: Record<Jacks['mode'], string> = { always: 'Toujours', auto: 'R-01 dessus', signal: 'Sur signal' };
const JACK_DIAL_LABELS: Record<JackDial, { label: string; title: string }> = {
  motion: { label: 'Mouvement choisi par', title: JACK_MOTIONS.map((motion, at) => `${at + 1} : ${JACK_MOTION_LABELS[motion]}`).join(', ') },
  angle: { label: 'Angle choisi par', title: `Cran 1 : ${JACK_ANGLE_STEP}°, puis ${JACK_ANGLE_STEP}° de plus par cran` },
  pace: { label: 'Vitesse choisie par', title: JACK_PACES.map((pace, at) => `${at + 1} : ${String(pace).replace('.', ',')} s`).join(', ') },
};

/** « Vérins » (lot VERINS-1, docs/195): three or six jacks lean the deck every way. */
function jackSection(entity: Entity, update: Update, room: Room | undefined, redraw: (next: Entity) => void): HTMLElement {
  const jacks = entity.jacks;
  const box = platformFold('platform-movement platform-jacks', 'Vérins (elle penche)', Boolean(jacks));
  box.dataset.platformJacks = String(jacks?.count ?? 0);
  const other = entity.route || entity.trap || entity.spring;
  if (other && !jacks) {
    box.append(el('p', { className: 'hint' }, 'Une plateforme à vérins reste sur place : ni trajet, ni piège, ni tremplin.'));
    return box;
  }
  const write = (change: (current: Jacks | undefined) => Jacks | undefined, live = false) => {
    let next: Entity | undefined;
    update(entity.id, item => {
      const value = change(item.jacks as Jacks | undefined);
      const { jacks: _old, ...rest } = item;
      void _old;
      if (!value) return (next = rest);
      // Jacks hold it: nothing else under it, no railing to lean with it, and room to lean.
      let held: Entity = rest;
      if (!item.jacks) {
        held = withFormChange(held, { param: ['mount', PLATFORM_MOUNTS.indexOf('float')] });
        if (platformChoice(held.form?.params ?? {}).edge === 'rail') held = withFormChange(held, { param: ['edge', PLATFORM_EDGES.indexOf('band')] });
        if ((held.form?.params.h ?? 0) < 0.3) held = withFormChange(held, { param: ['h', 0.6] });
      }
      return (next = { ...held, jacks: value });
    }, live);
    if (!live && next) redraw(next);
  };
  const choices = <T extends string | number>(label: string, key: string, values: readonly T[], words: (value: T) => string, now: T, pick: (value: T) => void) => {
    const row = el('div', { className: 'platform-choices', role: 'group' }, ...values.map(value => {
      const b = el('button', { type: 'button', className: 'platform-choice' }, words(value));
      b.dataset[key] = String(value);
      b.setAttribute('aria-pressed', String(value === now));
      b.onclick = () => pick(value);
      return b;
    }));
    row.setAttribute('aria-label', label);
    box.append(el('div', { className: 'platform-group' }, el('span', { className: 'platform-label' }, label), row));
    return row;
  };
  choices<0 | 3 | 6>('Nombre', 'jackCount', [0, 3, 6], value => value ? `${value} vérins` : 'Aucun', jacks?.count ?? 0,
    count => write(current => count ? { motion: count === 6 ? 'all' : 'waves', angle: 15, period: 5, mode: 'auto', ...current, count } : undefined));
  if (!jacks) {
    box.append(el('p', { className: 'hint' }, 'Des vérins la soulèvent et la penchent dans tous les sens : R-01 compense, glisse ou trébuche selon l’angle et sa forme.'));
    return box;
  }
  const slider = (label: string, key: 'angle' | 'period' | 'toward', [min, max]: readonly [number, number], step: number, value: number, show: (value: number) => string) => {
    const range = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
    range.setAttribute('aria-label', label);
    range.dataset.jack = key;
    const output = el('output', {}, show(value));
    range.oninput = () => { output.textContent = show(range.valueAsNumber); write(current => current && { ...current, [key]: range.valueAsNumber }, true); };
    range.onchange = () => write(current => current && { ...current, [key]: range.valueAsNumber });
    box.append(el('label', { className: 'settings-slider form-param' }, label, range, output));
  };
  choices('Mouvement', 'jackMotion', JACK_MOTIONS, value => JACK_MOTION_LABELS[value], jacks.motion, motion => write(current => current && { ...current, motion }));
  slider('Angle', 'angle', JACK_ANGLE, 1, jacks.angle, value => `${value}°`);
  if (jacks.motion === 'still') slider('Côté qui descend', 'toward', [0, 345], 15, jacks.toward ?? 0, value => `${value}°`);
  else slider('Durée d’un mouvement', 'period', JACK_PERIOD, 0.5, jacks.period, value => `${String(value).replace('.', ',')} s`);

  const sources = signalSources(entity, room);
  const modes = choices('En marche', 'jackMode', JACK_MODES, value => JACK_MODE_LABELS[value], jacks.mode,
    mode => write(current => {
      if (!current) return current;
      const { on: _on, ...rest } = current;
      void _on;
      return { ...rest, mode, ...(mode === 'signal' ? { on: sources[0]!.entity! } : {}) };
    }));
  const onSignal = modes.querySelector<HTMLButtonElement>('[data-jack-mode="signal"]')!;
  if (!sources.length && jacks.mode !== 'signal') {
    onSignal.disabled = true;
    onSignal.title = 'Posez d’abord un bouton, un levier ou une plaque dans la salle';
  }
  const picker = (label: string, title: string, key: string, list: { entity?: string | undefined; subject: string }[], now: string | undefined, none: string | undefined, pick: (id: string | undefined) => void) => {
    const select = el('select', { title }, ...(none ? [el('option', { value: '' }, none)] : []), ...list.map(source => el('option', { value: source.entity! }, source.subject)));
    select.value = now ?? '';
    select.setAttribute('aria-label', label);
    select.dataset.jackSource = key;
    select.onchange = () => pick(select.value || undefined);
    box.append(el('label', { className: 'settings-slider' }, label, select));
  };
  if (jacks.mode === 'signal') picker('Commandée par', '', 'on', sources, jacks.on, undefined, on => write(current => current && { ...current, on }));
  // A control with notches (step button, selector…) may choose each setting while playing.
  const dials = numberSources(entity, room);
  if (dials.length || jacks.dials) for (const dial of JACK_DIALS) {
    picker(JACK_DIAL_LABELS[dial].label, JACK_DIAL_LABELS[dial].title, dial, dials, jacks.dials?.[dial], 'Le réglage ci-dessus', on => write(current => {
      if (!current) return current;
      const { dials: old, ...rest } = current;
      const next = Object.fromEntries(Object.entries({ ...old, [dial]: on }).filter(([, value]) => value));
      return { ...rest, ...(Object.keys(next).length ? { dials: next } : {}) };
    }));
  }
  const most = Math.floor(reachedAngle(entity.size[0], entity.size[2], entity.form?.params.h ?? entity.size[1]));
  box.append(el('p', { className: 'hint' }, `${jacks.angle > most ? `À cette hauteur elle ne penche que de ${most}° : montez-la ou réduisez-la pour aller plus loin. ` : ''}${jacks.mode === 'always' ? 'Elle bouge sans arrêt, levée.' : 'Au repos elle est posée au sol, à plat : R-01 y monte en roulant.'} Ce que R-01 en fait se règle dans la fiche du robot.`));
  return box;
}

function trapSection(entity: Entity, update: Update, room: Room | undefined, redraw: (next: Entity) => void): HTMLElement {
  const trap = entity.trap;
  const box = platformFold('platform-movement platform-trap', 'Piège', Boolean(trap));
  box.dataset.platformTrap = trap?.kind ?? 'none';
  if (entity.route) {
    box.append(el('p', { className: 'hint' }, 'Une plateforme mobile ne peut pas être un piège : choisissez « Fixe » pour en faire un.'));
    return box;
  }
  const write = (change: (current: Trap | undefined) => Trap | undefined, live = false) => {
    let next: Entity | undefined;
    update(entity.id, item => {
      const value = change(item.trap);
      const { trap: _old, ...rest } = item;
      void _old;
      return (next = value ? { ...rest, trap: value } : rest);
    }, live);
    if (!live && next) redraw(next);
  };
  const sources = signalSources(entity, room);
  const buttons = (Object.keys(TRAPS) as TrapChoice[]).map(kind => {
    const b = el('button', { type: 'button', className: 'platform-choice', title: TRAPS[kind].title });
    b.innerHTML = `${svg(TRAPS[kind].icon)}<span>${TRAPS[kind].label}</span>`;
    b.dataset.platformTrapKind = kind;
    b.setAttribute('aria-pressed', String((trap?.kind ?? 'none') === kind));
    if (kind !== 'none' && kind !== 'collapse' && !sources.length) {
      b.disabled = true;
      b.title = 'Posez d’abord un bouton, un levier ou une plaque dans le niveau';
    }
    b.onclick = () => write(current => kind === 'none' ? undefined : {
      kind, after: current?.after ?? 1, back: current?.back ?? 4,
      ...(kind !== 'collapse' ? { on: current?.on && sources.some(source => source.entity === current.on) ? current.on : sources[0]!.entity! } : {}),
    });
    return b;
  });
  const row = el('div', { className: 'platform-choices', role: 'group' }, ...buttons);
  row.setAttribute('aria-label', 'Piège');
  box.append(row);
  if (!trap) return box;
  if (trap.kind !== 'collapse') {
    const select = el('select', {}, ...sources.map(source => {
      const option = el('option', { value: source.entity! }, source.subject);
      option.selected = source.entity === trap.on;
      return option;
    }));
    select.setAttribute('aria-label', 'Commandé par');
    select.dataset.trapOn = '';
    select.onchange = () => write(current => current && { ...current, on: select.value });
    box.append(el('label', { className: 'settings-slider' }, 'Commandé par', select));
  } else {
    const slider = (label: string, key: 'after' | 'back', min: number, max: number, step: number) => {
      const range = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(trap[key]) });
      range.setAttribute('aria-label', label);
      range.dataset.trap = key;
      const show = (value: number) => `${String(value).replace('.', ',')} s`;
      const output = el('output', {}, show(trap[key]));
      range.oninput = () => { output.textContent = show(range.valueAsNumber); write(current => current && { ...current, [key]: range.valueAsNumber }, true); };
      range.onchange = () => write(current => current && { ...current, [key]: range.valueAsNumber });
      box.append(el('label', { className: 'settings-slider form-param' }, label, range, output));
    };
    slider('Tombe après', 'after', 0.2, 10, 0.1);
    slider('Revient après', 'back', 1, 60, 0.5);
  }
  box.append(el('p', { className: 'hint' }, trap.kind === 'collapse'
    ? 'R-01 resté dessus : elle tremble 0,4 s puis tombe. Posez un « Trou noir » dessous pour que la chute compte.'
    : trap.kind === 'signal' ? 'Elle tremble puis tombe quand le signal s’allume, et revient quand il s’éteint.'
      : 'Cachée au départ, elle monte à sa place quand le signal s’allume, et retombe quand il s’éteint.'));
  return box;
}
