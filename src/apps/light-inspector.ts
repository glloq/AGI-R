/**
 * Lot LUMIERE-PIECE (greg 2026-12-21: « on doit facilement pouvoir configurer l'ambiance de la
 * pièce ; sinon, sans config spécifique, ça copie la lumière globale ? »). Two views of the
 * inspector, opened from the scene tree:
 *
 * - « Lumière du niveau (base) »: the light every room starts from (one sky, the fill suns, the one
 *   shadow sun: the engine has a single one for the level). Four levels in one click, the colours,
 *   the finer settings folded, then every room with its ambience, one click away.
 * - « Ambiance de la pièce »: « Comme le niveau » (the base as it is, the default) or a colour, a
 *   strength from 20 to 200 %, the ceiling's lamps and the lamps placed in the room.
 *
 * A room only multiplies the base (`roomTint`): nothing per frame more, whatever is chosen.
 */
import './light-inspector.css';
import type { EditLight } from '../rendering/view';
import { applyFloorPlan, planLighting, ROOM_LIGHT_MODES, type RoomLightMode } from '../content/floor-plan';
import { type Entity, type FloorPlan, type Room } from '../content/room';
import { parsedPlan } from '../content/parsed-plan';
import { ROOM_LIGHT_TINTS } from '../content/room-rects';
import { planRoomGroups } from '../content/room-groups';
import { storeyLabel } from '../content/floor-plan-storeys';
import { ceilingLightsPanel } from './ceiling-lights-panel';
import { ambienceControls } from './lighting-panel';
import type { mountSandboxEditor } from './sandbox-editor';
import { el, hint } from './dom';

type Editor = ReturnType<typeof mountSandboxEditor>;
type PlanRoom = FloorPlan['rooms'][number];

export interface LightInspectorHost {
  editor: Editor;
  /** Shows the level's light (`''`) or a room's (its id) in the inspector. */
  show(target: string): void;
  /** How the edit view is lit: the game's light shows what the player will see. */
  view?: { get(): EditLight; set(mode: EditLight): void };
  /** The floating panel of every light source. */
  openLights?(): void;
}

/** The strength of a room's light, as the author reads it. */
const percent = (level: number | undefined) => `${Math.round((level ?? 1) * 100)} %`;

/** What a room's light is, in words: « Comme le niveau », or its colour, and its strength. */
export function roomAmbienceText(room: Pick<PlanRoom, 'light' | 'lightLevel'>) {
  const base = room.light ? ROOM_LIGHT_MODES[room.light].label : 'Comme le niveau';
  return room.lightLevel !== undefined && room.lightLevel !== 1 ? `${base} · ${percent(room.lightLevel)}` : base;
}

/** The swatch of a light mode: its lamps' colour, else its ambience's. */
function modeColour(mode: RoomLightMode | undefined, sky: string) {
  if (!mode) return sky;
  const spec = ROOM_LIGHT_MODES[mode];
  if (spec.color) return spec.color;
  const [r, g, b] = ROOM_LIGHT_TINTS[mode].map(value => Math.round(Math.min(1, value) * 255));
  return `rgb(${r} ${g} ${b})`;
}

/**
 * The ambience of a room in three controls, shared by the inspector and the « Pièces » tool: the
 * colour in chips (« Comme le niveau » first, the default), the strength and the mist (none by default). `change` receives the
 * fields to set (undefined: taken away, the room copies the level again).
 */
export function roomAmbiencePicker(room: Pick<PlanRoom, 'light' | 'lightLevel' | 'mist'>, sky: string, change: (patch: { light?: RoomLightMode | undefined; lightLevel?: number | undefined; mist?: number | undefined }, done: string) => void) {
  const root = el('div', { className: 'room-ambience' });
  root.dataset.roomLight = '';
  const chips = el('div', { className: 'room-ambience-chips', role: 'group', ariaLabel: 'Couleur de la lumière de la pièce' });
  const choices: [RoomLightMode | '', string, string][] = [
    ['', 'Comme le niveau', 'La pièce copie la lumière du niveau telle quelle (par défaut)'],
    ...Object.entries(ROOM_LIGHT_MODES).map(([value, spec]): [RoomLightMode, string, string] => [value as RoomLightMode, spec.label,
      spec.dark ? 'Aucune lampe du plafond : seulement la lampe du robot et les voyants' : `Lampes et ambiance de la pièce en « ${spec.label.toLowerCase()} »`]),
  ];
  for (const [value, label, title] of choices) {
    const chip = el('button', { type: 'button', title }, el('i', { className: 'room-ambience-dot', style: `background:${modeColour(value || undefined, sky)}` }), label);
    chip.dataset.roomAmbience = value || 'level';
    chip.setAttribute('aria-pressed', String((room.light ?? '') === value));
    chip.onclick = () => { if ((room.light ?? '') !== value) change({ light: value || undefined }, `Lumière de la pièce : ${label.toLowerCase()}.`); };
    chips.append(chip);
  }
  const strength = el('input', { type: 'range', min: '0.2', max: '2', step: '0.05', value: String(room.lightLevel ?? 1), ariaLabel: 'Force de la lumière de la pièce' });
  strength.dataset.roomLightLevel = '';
  strength.disabled = room.light === 'dark';
  const shown = el('output', {}, percent(room.lightLevel));
  strength.oninput = () => { shown.textContent = percent(strength.valueAsNumber); };
  strength.onchange = () => {
    const value = Math.round(strength.valueAsNumber * 100) / 100;
    change({ lightLevel: Math.abs(value - 1) < 0.001 ? undefined : value }, `Force de la lumière de la pièce : ${percent(value)}.`);
  };
  const reset = el('button', { type: 'button', className: 'room-ambience-reset', title: 'Revenir à 100 %' }, 'Remettre à 100 %');
  reset.hidden = room.lightLevel === undefined || room.lightLevel === 1;
  reset.onclick = () => change({ lightLevel: undefined }, 'Force de la lumière de la pièce : 100 %.');
  root.append(chips, el('label', { className: 'surface-finish-slider room-ambience-strength', title: 'Ambiance et lampes du plafond de la pièce ensemble : 100 % = comme choisi' },
    el('span', {}, 'Force'), strength, shown), reset);
  const haze = (value: number | undefined) => value ? percent(value) : 'aucune';
  const mist = el('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(room.mist ?? 0), ariaLabel: 'Brume de la pièce' });
  mist.dataset.roomMist = '';
  const veil = el('output', {}, haze(room.mist));
  mist.oninput = () => { veil.textContent = haze(mist.valueAsNumber); };
  mist.onchange = () => change({ mist: mist.valueAsNumber || undefined }, `Brume de la pièce : ${haze(mist.valueAsNumber)}.`);
  root.append(el('label', { className: 'surface-finish-slider room-ambience-mist', title: 'Voile ce qui est loin, seulement dans cette pièce. Se voit en jeu et avec la vue « Lumière du jeu », pas en profil Éco' },
    el('span', {}, 'Brume'), mist, veil));
  return root;
}

/** « Vue en édition »: the work light hides the ambience of the rooms; the game's light shows it. */
function viewChoice(host: LightInspectorHost) {
  if (!host.view) return undefined;
  const mode = el('select', { ariaLabel: 'Vue en édition' },
    el('option', { value: 'work' }, 'Lumière de travail (tout lisible)'),
    el('option', { value: 'lit' }, 'Lumière du jeu, lampes allumées'),
    el('option', { value: 'start' }, 'Lumière du jeu, comme au départ'));
  mode.value = host.view.get();
  mode.dataset.lightView = '';
  mode.onchange = () => host.view!.set(mode.value as EditLight);
  const line = el('label', { className: 'light-inspector-view' }, 'Voir dans la vue ', mode);
  return host.view.get() === 'work'
    ? [line, hint('La lumière de travail montre tout pareil : choisissez « Lumière du jeu » pour voir l’ambiance des pièces.')]
    : [line];
}

/** Changes one room of the plan (one step of undo), the level rebuilt from it. */
function editRoom(editor: Editor, id: string, patch: (room: PlanRoom) => PlanRoom, done: string) {
  const level = editor.document;
  if (!level?.floorPlan) return;
  const whole = parsedPlan(level.floorPlan);
  const plan = { ...whole, rooms: whole.rooms.map(item => (item.id === id ? patch(item) : item)) };
  try {
    if (editor.commitPlan(applyFloorPlan(level, plan))) editor.report(`${done} (Ctrl+Z pour revenir)`);
  } catch (error) {
    editor.refuse(error instanceof Error ? error.message : String(error));
  }
}

/** A room patched, the fields set to undefined taken away (the plan keeps only what differs). */
/** The room with these fields; an undefined one is taken away. */
export function patched(room: PlanRoom, patch: Partial<PlanRoom>): PlanRoom {
  const next = { ...room, ...patch } as Record<string, unknown>;
  for (const [key, value] of Object.entries(patch)) if (value === undefined) delete next[key];
  return next as PlanRoom;
}

const LEVELS: readonly [number, string][] = [[1.3, 'Lumineux'], [0.9, 'Normal'], [0.55, 'Tamisé'], [0.25, 'Nuit']];

/** « Lumière du niveau (base) » in the inspector. */
export function levelLightSettings(level: Room, host: LightInspectorHost): HTMLElement {
  const { editor } = host;
  const root = el('section', { className: 'light-inspector' });
  root.dataset.lightInspector = 'level';
  root.append(el('h2', {}, 'Lumière du niveau'),
    hint('La base de toutes les pièces : une pièce sans réglage propre la copie telle quelle. Chaque pièce peut ensuite prendre sa couleur et sa force.'));
  // Four levels in one click: the ambience and the fill suns together (the plan's « niveau d'ambiance »).
  const presets = el('div', { className: 'room-ambience-chips', role: 'group', ariaLabel: 'Force de la lumière du niveau' });
  const current = level.lighting.ambient;
  for (const [value, label] of LEVELS) {
    const target = planLighting(value, level.lighting);
    const chip = el('button', { type: 'button', title: `Ciel et soleils d’ambiance réglés ensemble (${label.toLowerCase()})` }, label);
    chip.dataset.levelLight = String(value);
    chip.setAttribute('aria-pressed', String(Math.abs(target.ambient - current) < 0.01));
    chip.onclick = () => { if (editor.commit({ ...editor.document!, lighting: planLighting(value, editor.document!.lighting) })) editor.report(`Lumière du niveau : ${label.toLowerCase()} (Ctrl+Z pour revenir).`); };
    presets.append(chip);
  }
  const [ambient, ...fine] = ambienceControls(level, editor);
  ambient!.querySelector('h4')?.remove();
  const more = el('details', { className: 'light-inspector-more' }, el('summary', {}, 'Soleils, ombres et reflets'), ...fine);
  more.dataset.lightMore = '';
  root.append(el('h3', {}, 'Force'), presets, el('h3', {}, 'Ciel et sol'), ambient!, more, ...(viewChoice(host) ?? []));

  const plan = level.floorPlan ? parsedPlan(level.floorPlan) : undefined;
  if (plan?.rooms.length) {
    const list = el('ul', { className: 'light-inspector-rooms' });
    const storeys = new Set(plan.rooms.map(item => item.storey ?? 0)).size > 1;
    for (const item of plan.rooms) {
      const row = el('button', { type: 'button', title: 'Régler la lumière de cette pièce' },
        el('i', { className: 'room-ambience-dot', style: `background:${modeColour(item.light, level.lighting.ambientColor ?? '#e8f8ff')}` }),
        el('span', {}, item.label, storeys ? el('small', {}, ` · ${storeyLabel(plan, item.storey ?? 0)}`) : ''),
        el('em', {}, roomAmbienceText(item)));
      row.dataset.lightRoom = item.id;
      row.onclick = () => host.show(item.id);
      list.append(el('li', {}, row));
    }
    root.append(el('h3', {}, 'Pièces'), hint('« Comme le niveau » : la pièce suit tout réglage fait ici.'), list);
  }
  if (host.openLights) {
    const all = el('button', { type: 'button', className: 'room-ambience-reset', title: 'Toutes les lampes du niveau, chacune avec ses réglages' }, 'Toutes les sources lumineuses…');
    all.onclick = () => host.openLights!();
    root.append(all);
  }
  return root;
}

/** « Ambiance de la pièce » in the inspector. */
export function roomLightSettings(level: Room, id: string, host: LightInspectorHost): HTMLElement {
  const { editor } = host;
  const root = el('section', { className: 'light-inspector' });
  root.dataset.lightInspector = id;
  const back = el('button', { type: 'button', className: 'link-button', title: 'La lumière de base, et toutes les pièces' }, '← Lumière du niveau');
  back.dataset.lightBack = '';
  back.onclick = () => host.show('');
  const plan = level.floorPlan ? parsedPlan(level.floorPlan) : undefined;
  const room = plan?.rooms.find(item => item.id === id);
  if (!plan || !room) {
    root.append(back, hint('Cette pièce n’existe plus.'));
    return root;
  }
  root.append(back, el('h2', {}, `Lumière · ${room.label}`),
    hint(room.light || room.lightLevel !== undefined
      ? 'Réglage propre à la pièce : « Comme le niveau » la remet sur la lumière du niveau.'
      : 'La pièce copie la lumière du niveau. Choisissez une couleur ou une force pour lui donner la sienne.'));
  root.append(el('h3', {}, 'Ambiance'), roomAmbiencePicker(room, level.lighting.ambientColor ?? '#e8f8ff', (patch, done) => editRoom(editor, id, item => patched(item, patch), done)));
  root.append(el('h3', {}, 'Lampes du plafond'),
    ceilingLightsPanel(plan, room, patch => editRoom(editor, id, item => ({ ...item, ...patch }), 'Lampes du plafond changées.')));
  // The lamps of the room, generated or placed: one click to set one, one to take them all.
  const members = new Set(planRoomGroups(level)?.groups.find(group => group.id === id)?.members ?? []);
  const lamps = level.entities.filter((entity): entity is Entity => members.has(entity.id) && entity.mechanism?.type === 'light');
  if (lamps.length) {
    const list = el('ul', { className: 'light-inspector-rooms' });
    for (const lamp of lamps) {
      const off = lamp.mechanism?.type === 'light' && !lamp.mechanism.on;
      const row = el('button', { type: 'button', title: 'Régler cette lampe' }, el('i', { className: 'room-ambience-dot', style: `background:${lamp.color}` }), el('span', {}, lamp.label), el('em', {}, off ? 'éteinte au départ' : 'allumée'));
      row.dataset.lightLamp = lamp.id;
      row.onclick = () => editor.select(lamp.id);
      list.append(el('li', {}, row));
    }
    const all = el('button', { type: 'button', className: 'room-ambience-reset', title: 'Choisir toutes les lampes de la pièce ensemble' }, lamps.length > 1 ? `Choisir les ${lamps.length} lampes ensemble` : 'Choisir la lampe');
    all.onclick = () => editor.selectGroup(lamps.map(lamp => lamp.id));
    root.append(el('h3', {}, `Lampes de la pièce (${lamps.length})`), list, all);
  }
  root.append(...(viewChoice(host) ?? []));
  return root;
}
