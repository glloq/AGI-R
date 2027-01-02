/**
 * The rest of « Pièce choisie » in the « Pièces » tool (lot PIECES-9, greg 2026-12-18: « il reste
 * encore beaucoup de contrôles de création dans le modal plan »): what only the plan's window set on
 * a room until now, set in the 3D view's tool. The style in pictures, the floor, walls and ceiling
 * among their presets (MS-1, MS-2), the ceiling's lamps (MS-3), the room's light (EX-1), its
 * skirting boards (PL-17) and ZIA's network in it (Z-4). Same data (`floorPlan.rooms[]`), same
 * operations as the plan's card, so both stay in step.
 */
import type { FloorPlan, Room } from '../content/room';
import { applyRoomTheme, type RoomTheme } from '../content/floor-plan';
import { roomAmbiencePicker, roomAmbienceText } from './light-inspector';
import { ROOM_THEMES } from '../content/floor-plan-data';
import { swatch } from './floor-plan-markup';
import { surfacePresetPicker } from './surface-preset-picker';
import { ceilingLightsPanel } from './ceiling-lights-panel';
import { skirtingFields, skirtingText } from './skirting-fields';
import { floorZoneFields, floorZoneText } from './floor-zone-fields';
import { wallBaseFields, wallBaseText } from './wall-base-fields';
import { mountFurnish } from './furnish-fields';
import { ownWallsNote } from './wall-card';
import { el } from './dom';

type PlanRoom = FloorPlan['rooms'][number];
type Side = 'floor' | 'walls' | 'ceiling';

export interface RoomCardHost {
  /** Changes the storey's plan (one step of undo); false when refused. */
  edit(make: (storeyOnly: FloorPlan) => FloorPlan, done?: string): boolean;
  /** The level, for the surface pickers' previews. */
  level(): Room | undefined;
  /** Records the level with the furniture of a room (one step of undo), and says so: « Meubler » (docs/241). */
  commit(room: Room): boolean;
  say(text: string, kind?: 'info'): void;
  /** Goes to the drawing of a zone of the floor, in the view. */
  drawZone?(): void;
}

/** A room patched, an empty field taken away (the plan keeps only what differs from its default). */
export function patchRoom(plan: FloorPlan, id: string, patch: (room: PlanRoom) => PlanRoom): FloorPlan {
  return { ...plan, rooms: plan.rooms.map(item => item.id === id ? patch(item) : item) };
}
function withField<K extends keyof PlanRoom>(room: PlanRoom, key: K, value: PlanRoom[K] | undefined): PlanRoom {
  const next = { ...room, [key]: value };
  if (value === undefined) delete next[key];
  return next;
}

export function mountRoomCard(host: RoomCardHost) {
  const element = el('div', { className: 'room-card' });
  element.dataset.roomCard = '';
  /** The style and the furniture, first on the card; the rest comes after the openings and sizes (PIECES-29). */
  const head = el('div', { className: 'room-card' });
  const furnish = mountFurnish(host);
  let shown = '';
  /** A part to open at the next drawing of the card, whatever the author left it. */
  let asked = '';

  function section(title: string, open: boolean, ...children: (Node | string)[]) {
    const box = el('details', { className: 'room-card-part' }, el('summary', {}, title), ...children);
    box.open = open;
    return box;
  }

  /** Draws the card for the room (only when the room changed: a picker's window stays open). */
  function show(plan: FloorPlan | undefined, room: PlanRoom | undefined) {
    const key = plan && room ? JSON.stringify(room) : '';
    if (key === shown) return furnish.refresh();
    // The parts left open or closed by the author stay so for the next room.
    const opened = new Map([head, element].flatMap(box => [...box.querySelectorAll<HTMLDetailsElement>('details[data-room-card-part]')]).map(item => [item.dataset.roomCardPart!, item.open]));
    shown = key;
    head.replaceChildren();
    element.replaceChildren();
    if (!plan || !room) return;
    const id = room.id;
    // The style in pictures (as in the plan): floor, walls and ceiling of each theme.
    const themes = el('div', { className: 'floor-plan-theme-cards', role: 'group', ariaLabel: 'Style de la pièce' });
    for (const theme of Object.keys(ROOM_THEMES) as RoomTheme[]) {
      const card = el('button', { type: 'button', title: `Sol, murs et plafond « ${ROOM_THEMES[theme].label} »` },
        el('span', { className: 'floor-plan-swatches' }, ...(['floor', 'walls', 'ceiling'] as const).map(part => el('i', { style: `background:${swatch(ROOM_THEMES[theme][part])}` }))),
        el('span', {}, ROOM_THEMES[theme].label));
      card.dataset.roomThemeCard = theme;
      card.setAttribute('aria-pressed', String(room.theme === theme));
      card.onclick = () => host.edit(sp => applyRoomTheme(sp, id, theme), `Style « ${ROOM_THEMES[theme].label} » donné à la pièce.`);
      themes.append(card);
    }
    // Each side among its presets; a finish changed by hand: the room is no longer its theme.
    const picker = (side: Side) => {
      const box = surfacePresetPicker(side, room[side], next => host.edit(sp => patchRoom(sp, id, item => {
        const custom = { ...item, [side]: next };
        delete custom.theme;
        return custom;
      }), { floor: 'Sol de la pièce changé.', walls: 'Murs de la pièce changés.', ceiling: 'Plafond de la pièce changé.' }[side]), { room: host.level });
      box.dataset.roomSurface = side;
      return box;
    };
    const lamps = ceilingLightsPanel(plan, room, patch => host.edit(sp => patchRoom(sp, id, item => ({ ...item, ...patch })), 'Lampes du plafond changées.'));
    // The room's ambience, the same picker as the inspector's « Lumière de la pièce » (LUMIERE-PIECE).
    const mode = roomAmbiencePicker(room, host.level()?.lighting.ambientColor ?? '#e8f8ff', (patch, done) => host.edit(sp => patchRoom(sp, id, item => {
      let next = item;
      for (const [key, value] of Object.entries(patch)) next = withField(next, key as 'light' | 'lightLevel' | 'mist', value as never);
      return next;
    }), done));
    const skirting = skirtingFields(room, (make, done) => host.edit(sp => patchRoom(sp, id, make), done), { room: host.level });
    const wallBase = wallBaseFields(room, (make, done) => host.edit(sp => patchRoom(sp, id, make), done), { room: host.level });
    const zones = floorZoneFields(room, (make, done) => host.edit(sp => patchRoom(sp, id, make), done), { room: host.level, ...(host.drawZone ? { draw: host.drawZone } : {}) });
    const network = el('select', { ariaLabel: 'Réseau de ZIA dans la pièce', title: 'Qualité du réseau de ZIA dans la pièce : bon, moyen (lettres lentes), faible (pas de réponse), coupé (ZIA ne parle que par un haut-parleur)' });
    network.dataset.roomNetwork = '';
    network.append(new Option('Bon (par défaut)', ''), new Option('Moyen', '2'), new Option('Faible', '1'), new Option('Coupé', '0'));
    network.value = room.ziaNetwork === undefined || room.ziaNetwork === 3 ? '' : String(room.ziaNetwork);
    network.onchange = () => host.edit(sp => patchRoom(sp, id, item => withField(item, 'ziaNetwork', network.value === '' ? undefined : Number(network.value))), 'Réseau de la pièce changé.');
    const parts: [string, string, boolean, (Node | string)[]][] = [
      ['style', `Style : ${room.theme ? ROOM_THEMES[room.theme].label : 'personnalisé'}`, true, [themes]],
      ['furnish', 'Meubler', false, [furnish.fields(id)]],
      ['surfaces', 'Revêtements', false, [el('b', {}, 'Sol'), picker('floor'), el('b', {}, 'Murs'), picker('walls'), ...ownWallsNote(room, (make, done) => host.edit(sp => patchRoom(sp, id, make), `${done}.`)), el('b', {}, 'Plafond'), picker('ceiling')]],
      ['light', `Lumière : ${roomAmbienceText(room).toLowerCase()}`, false, [el('b', {}, 'Ambiance'), mode, el('b', {}, 'Lampes du plafond'), lamps]],
      ['skirting', `Plinthes : ${skirtingText(room)}`, false, [skirting]],
      ['wall-base', `Bas de mur : ${wallBaseText(room)}`, false, [wallBase]],
      ['floor-zones', `Zones de sol : ${floorZoneText(room)}`, false, [zones]],
      ['more', `Réseau de ZIA : ${({ 0: 'coupé', 1: 'faible', 2: 'moyen' } as Record<number, string>)[room.ziaNetwork ?? 3] ?? 'bon'}`, false, [el('label', {}, 'Réseau de ZIA ', network)]],
    ];
    for (const [key, title, open, children] of parts) {
      const part = section(title, key === asked || (opened.get(key) ?? open), ...children);
      part.dataset.roomCardPart = key;
      (key === 'style' || key === 'furnish' ? head : element).append(part);
    }
    asked = '';
  }

  return { head, element, show, /** Opens a part when the card is next drawn. */ open: (part: string) => { asked = part; } };
}
