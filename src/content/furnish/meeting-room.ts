import { against, aside, clamp, clock, lounge, onWall, own, small, step, surfaces, type FurnishTheme, type FurnishUnit, type UnitPart } from './unit';

/** The table and its chairs: along both sides, at one end now and then; a seat or two missing. */
const table = (from: number, to: number): FurnishUnit => ({
  place: 'middle', front: [[to / 2 + 0.95, 0], [-to / 2 - 0.95, 0]],
  parts: random => {
    const width = step(from + (to - from) * random()), across = Math.max(2, Math.floor((width - 0.1) / 0.65));
    const chair = (at: readonly [number, number], yaw: number): UnitPart => own('meeting-chair', at, { yaw, lean: 15, tint: 'seat' });
    const chairs = Array.from({ length: across }, (_, k) => (k - (across - 1) / 2) * Math.min(0.75, width / across)).flatMap(x => [chair([x, 0.92], 2), chair([x, -0.92], 0)]);
    for (let gone = Math.floor(random() * 3); gone > 0; gone--) chairs.splice(Math.floor(random() * chairs.length), 1);
    return [own('conference-table', [0, 0], { size: [width, 0.75, 1.1], tint: 'wood', garnish: ['tidy', 'sparse', 'messy', 'none'] }), ...chairs];
  },
});
/** The small one, for a small room. */
const corner: FurnishUnit = {
  place: 'middle', front: [[1, 0]],
  parts: random => [own('table', [0, 0], { tint: 'wood' }), own('meeting-chair', [0, 0.72], { yaw: 2, lean: 15, tint: 'seat' }), ...(random() < 0.7 ? [own('meeting-chair', [0, -0.72], { lean: 15, tint: 'seat' })] : [])],
};
const speaker: FurnishUnit = { place: 'wall', off: [0.5, 0.8], corner: 0.5, front: [[0, 0.8]], parts: () => [own('lectern', [0, 0], { tint: 'wood' })] };

/** Salle de réunion: the big table, what is shown on the walls. */
export const meetingRoom: FurnishTheme = {
  label: 'Salle de réunion',
  help: 'Grande table et chaises, écran, tableau blanc, paperboard, pupitre, plantes',
  most: 100,
  dress: ['meeting', surfaces(['carpet', '#aebac6'], ['plaster', '#d3dade']), surfaces(['carpet', '#a89a8c'], ['plaster', '#ebe6da'])],
  palettes: [
    { wood: '#8a6a4a', metal: '#8a949c', seat: '#2f4858', screen: '#d9dde0' },
    { wood: '#d8c8a0', metal: '#b9c0c6', seat: '#8c2f39', screen: '#e8eef0' },
    { wood: '#6e5033', metal: '#5a6066', seat: '#3d5a40', screen: '#e4e0d4' },
    { wood: '#c8b08a', metal: '#6f8796', seat: '#c9a227', screen: '#d9dde0' },
    { wood: '#e0dcd0', metal: '#8a949c', seat: '#3d4a52', screen: '#e8eef0' },
  ],
  program: [
    { units: [table(2, 3.2)], backup: corner, count: (area, random) => (area >= 17 ? clamp(Math.floor(area / 40 + 0.6 + 0.4 * random()), 1, 3) : 0), stands: ['conference-table'] },
    { units: [corner], count: area => (area < 17 ? 1 : 0), stands: ['conference-table', 'table'] },
    { units: [speaker], count: (area, random) => (area >= 28 && random() < 0.6 ? 1 : 0), stands: ['lectern'] },
    { units: [onWall('video-conference-screen', 1.5), onWall('whiteboard', 1.62, { tint: 'screen' }), onWall('corkboard', 1.6), onWall('logo-wall', 1.8)], count: (area, random) => clamp(area / 13 + random(), 1, 4), stands: ['video-conference-screen', 'whiteboard', 'corkboard', 'logo-wall'] },
    { units: [against('flipchart', {}, 0.5), against('tambour-cabinet', { tint: 'metal', garnish: ['tidy', 'none'] }), against('binder-shelf', { tint: 'metal', garnish: ['tidy', 'sparse'] }), against('trophy-cabinet'), aside('stacked-chairs', { tint: 'seat' }), aside('water-cooler', { tint: 'screen' }, 0.4)], count: (area, random) => clamp(area / 11 + random(), 1, 5), stands: ['flipchart', 'tambour-cabinet', 'binder-shelf', 'trophy-cabinet', 'stacked-chairs', 'water-cooler'] },
    { units: [lounge], count: (area, random) => (area >= 34 && random() < 0.5 ? 1 : 0), stands: ['sofa'] },
    { units: [...small, aside('trash-bin')], count: (area, random) => clamp(area / 12 + random(), 1, 4), stands: ['plant', 'plant-snake', 'coat-rack', 'trash-bin'] },
    { units: [clock], count: (_, random) => (random() < 0.7 ? 1 : 0), stands: ['clock'] },
  ],
};
