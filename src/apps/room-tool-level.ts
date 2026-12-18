/**
 * « Tout le niveau » in the « Pièces » tool (lot PIECES-12, greg 2026-12-18): the settings of the
 * whole floor plan that only the plan's window had. A style for every room of the storey (with
 * the style's lamps or not), the lights of the rooms (all lit, none, shadows), the default
 * ceiling height, the walls' thickness, and starting again from a model of plan. Same data and
 * operations as the plan's « Styles » and « Niveau » panels.
 */
import type { FloorPlan } from '../content/room';
import { applyRoomTheme, roomAt, type RoomTheme } from '../content/floor-plan';
import { ROOM_THEMES } from '../content/floor-plan-data';
import { PLAN_PRESET_LIST } from '../content/floor-plan-preset-list';
import { swatch } from './floor-plan-markup';
import { el } from './dom';

export interface LevelHost {
  /** The whole plan (every storey). */
  whole(): FloorPlan | undefined;
  /** Changes the storey shaped (one step of undo); false when refused. */
  editStorey(make: (storeyOnly: FloorPlan) => FloorPlan, done: string): boolean;
  /** Changes the whole plan (one step of undo); false when refused. */
  editWhole(make: (whole: FloorPlan) => FloorPlan, done: string): boolean;
}

/** A room with lamps placed by hand keeps them (they take the style's lamp unless chosen). */
const ownLamps = (plan: FloorPlan, roomId: string) => plan.lamps.some(item => roomAt(plan, item.x, item.z)?.id === roomId);

/** Every room of a plan given a style; its lamps too when asked (as the plan's « Styles »). */
export function styleAllRooms(plan: FloorPlan, theme: RoomTheme, lights: boolean): FloorPlan {
  let next = plan;
  for (const room of plan.rooms) next = applyRoomTheme(next, room.id, theme);
  return { ...next, rooms: next.rooms.map(item => ({ ...item, lights: lights && !ownLamps(next, item.id) })) };
}
/** « Éclairer toutes les pièces »: the generated lamps in every room without lamps of its own. */
export const lightAllRooms = (plan: FloorPlan): FloorPlan => ({ ...plan, rooms: plan.rooms.map(item => ({ ...item, lights: !ownLamps(plan, item.id) })) });
/** « Retirer les lumières »: no lamp at all. */
export const unlightRooms = (plan: FloorPlan): FloorPlan => ({ ...plan, rooms: plan.rooms.map(item => ({ ...item, lights: false })), lamps: [] });

export function mountLevelPart(host: LevelHost) {
  const element = el('details', { className: 'room-card-part room-level' });
  element.dataset.roomLevel = '';
  const summary = el('summary', { title: 'Réglages de toutes les pièces : style, lumières, hauteur par défaut, murs, modèle de plan' }, 'Tout le niveau');
  const lights = el('input', { type: 'checkbox', checked: true });
  lights.dataset.roomLevelStyleLights = '';
  const themes = el('div', { className: 'floor-plan-theme-cards', role: 'group', ariaLabel: 'Style de toutes les pièces de l’étage' });
  for (const theme of Object.keys(ROOM_THEMES) as RoomTheme[]) {
    const card = el('button', { type: 'button', title: `Sol, murs et plafond « ${ROOM_THEMES[theme].label} » pour toutes les pièces de l’étage` },
      el('span', { className: 'floor-plan-swatches' }, ...(['floor', 'walls', 'ceiling'] as const).map(part => el('i', { style: `background:${swatch(ROOM_THEMES[theme][part])}` }))),
      el('span', {}, ROOM_THEMES[theme].label));
    card.dataset.roomLevelTheme = theme;
    card.onclick = () => host.editStorey(sp => styleAllRooms(sp, theme, lights.checked), `Style « ${ROOM_THEMES[theme].label} » donné à toutes les pièces de l’étage.`);
    themes.append(card);
  }
  const lightAll = el('button', { type: 'button', title: 'Les lampes du style dans chaque pièce de l’étage qui n’a pas de lampe posée à la main' }, 'Éclairer toutes les pièces');
  lightAll.dataset.roomLevelLightAll = '';
  lightAll.onclick = () => host.editStorey(lightAllRooms, 'Toutes les pièces de l’étage sont éclairées.');
  const lightNone = el('button', { type: 'button', title: 'Aucune lampe dans les pièces de l’étage (Ctrl+Z pour revenir)' }, 'Retirer les lumières');
  lightNone.dataset.roomLevelLightNone = '';
  lightNone.onclick = () => host.editStorey(unlightRooms, 'Lumières des pièces de l’étage retirées.');
  const shadows = el('input', { type: 'checkbox' });
  shadows.dataset.roomLevelShadows = '';
  shadows.onchange = () => host.editWhole(whole => ({ ...whole, ambience: { level: whole.ambience?.level ?? 0.9, shadows: shadows.checked } }), shadows.checked ? 'Ombres projetées par les lampes des pièces.' : 'Plus d’ombres projetées par les lampes des pièces.');
  const height = el('input', { type: 'number', min: '2', max: '8', step: '0.1', ariaLabel: 'Hauteur sous plafond par défaut (m)' });
  height.dataset.roomLevelHeight = '';
  height.onchange = () => {
    const value = Number(height.value.replace(',', '.'));
    if (Number.isFinite(value)) host.editWhole(whole => ({ ...whole, height: Math.min(8, Math.max(2, value)) }), 'Hauteur par défaut changée : les pièces sans hauteur à elles suivent.');
  };
  const wall = el('input', { type: 'number', min: '0.05', max: '0.5', step: '0.01', ariaLabel: 'Épaisseur des murs (m)' });
  wall.dataset.roomLevelWall = '';
  wall.onchange = () => {
    const value = Number(wall.value.replace(',', '.'));
    if (Number.isFinite(value)) host.editWhole(whole => ({ ...whole, wall: Math.min(0.5, Math.max(0.05, value)) }), 'Épaisseur des murs changée.');
  };
  const presets = el('div', { className: 'room-free', role: 'group', ariaLabel: 'Modèles de plan' });
  for (const preset of PLAN_PRESET_LIST) {
    const button = el('button', { type: 'button', title: `${preset.summary} : remplace tout le plan (Ctrl+Z pour revenir)` }, preset.label);
    button.dataset.roomLevelPreset = preset.id;
    // The models' code loads only when one is chosen.
    button.onclick = () => void import('../content/floor-plan-presets').then(({ PLAN_PRESETS }) => {
      const model = PLAN_PRESETS.find(item => item.id === preset.id);
      if (model) host.editWhole(() => model.make(), `Plan remplacé par « ${preset.label} » (Ctrl+Z pour revenir).`);
    });
    presets.append(button);
  }
  element.append(summary,
    el('b', {}, 'Style de toutes les pièces de l’étage'), el('label', { className: 'room-check' }, lights, ' Avec les lampes du style'), themes,
    el('b', {}, 'Lumière des pièces'), el('div', { className: 'room-free' }, lightAll, lightNone),
    el('label', { className: 'room-check', title: 'Une lumière par pièce projette des ombres ; le profil graphique en accorde 1 à 3 à la fois, à la pièce du robot d’abord' }, shadows, ' Ombres projetées'),
    el('b', {}, 'Dimensions'), el('label', {}, 'Hauteur par défaut (m) ', height), el('label', {}, 'Épaisseur des murs (m) ', wall),
    el('b', {}, 'Repartir d’un modèle'), presets);

  /** The fields show the plan as it is (not while the author types in them). */
  function show() {
    const whole = host.whole();
    element.hidden = !whole;
    if (!whole) return;
    shadows.checked = Boolean(whole.ambience?.shadows);
    if (document.activeElement !== height) height.value = String(whole.height);
    if (document.activeElement !== wall) wall.value = String(whole.wall);
  }
  return { element, show };
}
