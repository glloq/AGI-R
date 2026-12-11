import { expect, test } from 'vitest';
import { floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { ROOM_THEMES } from '../src/content/floor-plan-data';
import { roomStyles } from '../src/content/room-styles';
import { roomSchema } from '../src/content/room-migrations';
import { FLOOR_PRESETS, floorPreset, presetMaterial, surfacePresets } from '../src/content/surface-presets';
import { surfaceMaterials } from '../src/content/surface-materials';

test('les 12 sols de greg, dans son ordre, chacun avec un roulement et une matière physique', () => {
  expect(surfacePresets('floor').map(id => surfaceMaterials[id].label)).toEqual([
    'Dalle béton', 'Tôle à pastilles', 'Carrelage', 'Bois en lames', 'Caillebotis', 'Panneaux industriels', 'Moquette',
    'Sol siliconé', 'Damier', 'Tôle perforée', 'Sol caoutchouc à pastilles', 'Marbre',
  ]);
  expect(FLOOR_PRESETS.every(preset => preset.roll && preset.physics)).toBe(true);
  // Every theme and style of a room already floors with a preset.
  for (const theme of Object.values(ROOM_THEMES)) expect(floorPreset(theme.floor.material)).toBeDefined();
  for (const style of Object.values(roomStyles)) expect(floorPreset(style.floor.material)).toBeDefined();
});

test('une matière hors de la liste devient la plus proche ; une image ne change jamais', () => {
  expect(presetMaterial('floor', 'linoleum')).toBe('resin');
  expect(presetMaterial('floor', 'terrazzo')).toBe('marble');
  expect(presetMaterial('floor', 'brushed-metal')).toBe('tread-plate');
  expect(presetMaterial('floor', 'carpet')).toBe('carpet');
  expect(presetMaterial('floor', 'tex-0123456789abcdef')).toBe('tex-0123456789abcdef');
  for (const id of Object.keys(surfaceMaterials)) expect(surfacePresets('floor')).toContain(presetMaterial('floor', id));
});

test('le plan garde les réglages du sol et les donne à la dalle', () => {
  const plan = singleRoomPlan();
  const room = plan.rooms[0]!;
  const next = { ...plan, rooms: [{ ...room, floor: { material: 'resin', tint: '#a0b0c0', rotation: 90 as const, roughness: 0.2, metalness: 0.4, emission: 0.1, scale: 1.5 } }] };
  const slab = floorPlanEntities(next).find(entity => entity.structure === 'floor')!;
  expect(slab.surface).toEqual({ material: 'resin', tint: '#a0b0c0', rotation: 90, roughness: 0.2, metalness: 0.4, emission: 0.1, scale: 1.5 });
});

test('migration v99 : les sols des pièces prennent leur preset, le reste ne bouge pas', () => {
  const plan = singleRoomPlan();
  const room = floorPlanRoom({ ...plan, rooms: [{ ...plan.rooms[0]!, floor: { material: 'linoleum', tint: '#778899' }, walls: { material: 'brick' } }] }, 'mig', 'Migration');
  const old = { ...room, schemaVersion: 93 };
  const upgraded = roomSchema.parse(old);
  expect(upgraded.floorPlan!.rooms[0]!.floor).toEqual({ material: 'resin', tint: '#778899' });
  expect(upgraded.floorPlan!.rooms[0]!.walls.material).toBe('brick');
  const slab = upgraded.entities.find(entity => entity.id.startsWith('plan-floor-'))!;
  expect(slab.surface?.material).toBe('resin');
  expect(upgraded.entities.filter(entity => entity.structure === 'wall').every(entity => JSON.stringify(entity.surface).includes('brick'))).toBe(true);
});

test('Complexe montre plusieurs sols de la liste, tous des presets', async () => {
  const { complexePlan } = await import('../src/content/maps/complexe');
  const floors = complexePlan().rooms.map(room => room.floor.material);
  expect(floors.every(material => floorPreset(material))).toBe(true);
  expect(new Set(floors).size).toBeGreaterThanOrEqual(4);
  expect(complexePlan().rooms.find(room => room.id === "verte")).toMatchObject({ floor: { material: "resin" }, skirting: "cove" });
  expect(complexePlan().rooms.filter(room => room.walls.material === "board-concrete").map(room => room.id)).toEqual(["chaufferie", "reserve"]);
});

test('plinthes « remontée du sol » : le tapis de la pièce monte sur le mur, dans la finition du sol', () => {
  const plan = singleRoomPlan();
  const room = { ...plan.rooms[0]!, floor: { material: 'resin', tint: '#9fb4a6' }, skirting: 'cove' as const };
  const boards = floorPlanEntities({ ...plan, rooms: [room] }).filter(entity => entity.id.startsWith('plan-skirting-'));
  expect(boards.length).toBeGreaterThan(0);
  for (const board of boards) {
    expect(board.surface).toEqual({ material: 'resin', tint: '#9fb4a6' });
    expect(board.size[1]).toBeCloseTo(0.12);
  }
});

test('murs (13, dont le béton banché) et plafonds (8) : leurs listes, et le repli de chaque matière', () => {
  expect(surfacePresets('walls').map(id => surfaceMaterials[id].label)).toEqual([
    'Plâtre lisse', 'Peinture écaillée', 'Papier peint rayé', 'Briques', 'Panneaux industriels', 'Dalle béton', 'Béton banché',
    'Tôle ondulée', 'Carrelage', 'Bois en lames', 'Tissu acoustique', 'Pierre de taille', 'Métal rouillé',
  ]);
  expect(surfacePresets('ceiling').map(id => surfaceMaterials[id].label)).toEqual([
    'Dalles de faux plafond', 'Plâtre lisse', 'Dalle béton', 'Panneaux industriels', 'Caillebotis', 'Tôle perforée', 'Tôle ondulée', 'Bois en lames',
  ]);
  for (const use of ['walls', 'ceiling'] as const) {
    for (const id of Object.keys(surfaceMaterials)) expect(surfacePresets(use)).toContain(presetMaterial(use, id));
    for (const theme of Object.values(ROOM_THEMES)) expect(surfacePresets(use)).toContain(theme[use].material);
    for (const style of Object.values(roomStyles)) expect(surfacePresets(use)).toContain(style[use].material);
  }
  expect(presetMaterial('walls', 'marble')).toBe('stone');
  expect(presetMaterial('ceiling', 'tiles')).toBe('ceiling-tiles');
});

test('migration v99 : murs et plafonds des pièces vers leur preset, faces comprises ; les conduits gardent leur habillage', () => {
  const plan = singleRoomPlan();
  const room = floorPlanRoom({ ...plan, rooms: [{ ...plan.rooms[0]!, walls: { material: 'marble', tint: '#ddeeff' }, ceiling: { material: 'tiles' } }] }, 'mig', 'Migration');
  const upgraded = roomSchema.parse({ ...room, schemaVersion: 93 });
  expect(upgraded.floorPlan!.rooms[0]!.walls).toEqual({ material: 'stone', tint: '#ddeeff' });
  expect(upgraded.floorPlan!.rooms[0]!.ceiling.material).toBe('ceiling-tiles');
  const text = JSON.stringify(upgraded.entities.filter(entity => /^plan-(wall|ceiling)-/.test(entity.id)));
  expect(text).not.toContain('marble');
  expect(text).not.toContain('"tiles"');
  expect(text).toContain('stone');
});
