import { describe, expect, it } from 'vitest';
import { darkRooms, lampShadowRule } from '../src/content/engine-settings';
import { applyFloorPlan, floorPlanRoom, planLighting, singleRoomPlan } from '../src/content/floor-plan';
import { ROOM_LIGHT_MODES, THEME_LIGHTS } from '../src/content/floor-plan-data';
import { floorPlanSchema, ROOM_SCHEMA_VERSION, STANDARD_LIGHTING, type Entity } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { compileLevel } from '../src/content/level-manifest';

const shell = () => createClosedRoom('salle', 'Salle', { width: 4, depth: 4, height: 2.4 });
const lamp = (id: string, x: number, z: number, mechanism: Record<string, unknown> = {}) =>
  ({ id, label: 'Lampe', position: [x, 2.2, z], size: [0.2, 0.1, 0.2], color: '#ffffff', solid: false, mechanism: { type: 'light', kind: 'point', ...mechanism } });
const v61 = (extra: Record<string, unknown> = {}) => ({ ...shell(), schemaVersion: 61, ...extra }) as Record<string, unknown>;
const lightOf = (document: unknown) => (document as { lighting?: Record<string, unknown> }).lighting;

describe('lumière standard sans soleil (ADR 0137)', () => {
  it('une salle qui ne dit rien de sa lumière prend les trois soleils, sans soleil à ombre', () => {
    const room = roomSchema.parse(shell());
    expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(room.lighting).toEqual(STANDARD_LIGHTING);
    expect(room.lighting.sun).toBe(false);
    expect(room.lighting.fill?.intensity).toBeGreaterThan(0);
    // An explicit block without `sun` has no sun either.
    expect(roomSchema.parse({ ...shell(), lighting: { ambient: 1 } }).lighting.sun).toBe(false);
    expect(roomSchema.parse({ ...shell(), lighting: { ambient: 1, sun: true } }).lighting.sun).toBe(true);
  });

  it('v61 → v62 : une salle sans bloc de lumière passe à la lumière standard', () => {
    const silent = v61();
    delete silent.lighting;
    expect(lightOf(migrateRoom(silent))).toBeUndefined();
    expect(roomSchema.parse(silent).lighting).toEqual(STANDARD_LIGHTING);
  });

  it('v61 → v62 : le soleil d’une salle part dans les trois soleils, à niveau égal sur le sol', () => {
    // Sun left to its defaults (2.4 at 51.3°): 2.4 × sin 51.3° / 1.72 = 1.09.
    expect(lightOf(migrateRoom(v61({ lighting: { ambient: 0.8 } })))).toEqual(
      { ambient: 0.8, sun: false, fill: { intensity: 1.09, color: '#fff1db', azimuth: 15, elevation: 35 } });
    // Its own sun: colour kept, settings kept for an author who switches it back on.
    const key = { intensity: 1.2, color: '#ffd9a0', azimuth: 40, elevation: 30 };
    expect(lightOf(migrateRoom(v61({ lighting: { sun: true, key } })))).toEqual(
      { ambient: 2, sun: false, key, fill: { intensity: 0.35, color: '#ffd9a0', azimuth: 15, elevation: 35 } });
    // Fill suns already there grow by the sun's share and keep their colour and direction; capped at 2.
    const fill = { intensity: 0.5, color: '#aabbcc', azimuth: 80, elevation: 20 };
    expect(lightOf(migrateRoom(v61({ lighting: { ambient: 1, fill } })))).toEqual({ ambient: 1, sun: false, fill: { ...fill, intensity: 1.59 } });
    expect(lightOf(migrateRoom(v61({ lighting: { ambient: 1, key: { intensity: 6, elevation: 90 } } })))).toMatchObject({ fill: { intensity: 2 } });
  });

  it('v61 → v62 : une salle déjà sans soleil garde sa lumière, ambiance écrite', () => {
    expect(lightOf(migrateRoom(v61({ lighting: { sun: false } })))).toEqual({ ambient: 2, sun: false });
    expect(lightOf(migrateRoom(v61({ lighting: { ambient: 0.1, sun: false } })))).toEqual({ ambient: 0.1, sun: false });
    // A dark room stays dark: the lamp of the robot keeps its shadow there.
    const dark = roomSchema.parse(v61({ lighting: { ambient: 0.1, sun: false } }));
    expect(lampShadowRule(dark.lighting)).toBe('always');
  });

  it('v61 → v62 : les lampes gardent leur puissance et leur portée d’avant (3 et 5 m)', () => {
    const before = v61({ entities: [...shell().entities, lamp('a', 0, 0), lamp('b', 1, 0, { intensity: 0.8, range: 2 })] });
    const entities = roomSchema.parse(before).entities;
    expect(entities.find(entity => entity.id === 'a')?.mechanism).toMatchObject({ intensity: 3, range: 5 });
    expect(entities.find(entity => entity.id === 'b')?.mechanism).toMatchObject({ intensity: 0.8, range: 2 });
    // A document without a list of entities is left to the validation.
    expect(migrateRoom({ schemaVersion: 61, id: 'vide' })).toEqual({ schemaVersion: ROOM_SCHEMA_VERSION, id: 'vide' });
  });
});

describe('lampes « traces » (ADR 0137)', () => {
  it('une lampe neuve éclaire peu et près : 1,2 sur 3 m', () => {
    const room = roomSchema.parse({ ...shell(), entities: [...shell().entities, lamp('a', 0, 0)] });
    expect(room.entities.find(entity => entity.id === 'a')?.mechanism).toMatchObject({ intensity: 1.2, range: 3 });
  });

  it('les lampes des thèmes sont des traces : aucune ne porte la lumière d’une pièce', () => {
    for (const light of Object.values(THEME_LIGHTS)) {
      expect(light.intensity).toBeLessThanOrEqual(1.8);
      expect(light.range).toBeLessThanOrEqual(3.5);
      expect(light.intensity).toBeGreaterThan(0);
    }
  });

  it('la lumière d’un plan suit son niveau d’ambiance, par les trois soleils', () => {
    expect(planLighting(0.9)).toEqual(STANDARD_LIGHTING);
    const dim = planLighting(0.45);
    expect(dim.ambient).toBeCloseTo(STANDARD_LIGHTING.ambient / 2);
    expect(dim.fill?.intensity).toBeCloseTo(STANDARD_LIGHTING.fill.intensity / 2);
    expect(dim.sun).toBe(false);
    // Bounded by the schema, colours and direction of the room kept.
    const own = { ...STANDARD_LIGHTING, fill: { ...STANDARD_LIGHTING.fill, color: '#ffccaa', azimuth: 70 } };
    const bright = planLighting(4, own);
    expect(bright.ambient).toBeLessThanOrEqual(4);
    expect(bright.fill).toEqual({ ...own.fill, intensity: 2 });
    const plan = { ...singleRoomPlan(6, 6), ambience: { level: 0.45, shadows: false } };
    expect(floorPlanRoom(plan, 'plan', 'Plan').lighting).toEqual(dim);
    const room = roomSchema.parse(shell());
    // Applied to a room, the plan leaves its light alone: the ambience is the tree's (réponse 178).
    expect(applyFloorPlan(room, plan).lighting).toEqual(room.lighting);
    expect(applyFloorPlan(room, singleRoomPlan(6, 6)).lighting).toEqual(room.lighting);
  });
});

describe('pièce sombre d’un plan (ADR 0137)', () => {
  const base = singleRoomPlan(8, 6);
  const plan = floorPlanSchema.parse({
    ...base,
    rooms: [{ ...base.rooms[0]!, id: 'atelier', lights: true }, { ...base.rooms[0]!, id: 'reserve', x: 4, width: 4 }, { ...base.rooms[0]!, id: 'couloir', x: 8, width: 2 }],
    doors: [{ id: 'p', x: 4, z: 0, kind: 'passage' }, { id: 'q', x: 8, z: 0, kind: 'passage' }],
  });
  const light = (x: number, on = true) => roomSchema.parse({ ...shell(), entities: [lamp('l', x, 0, { on })] }).entities as Entity[];

  it('est sombre la pièce sans lampe allumée, quand une autre en a', () => {
    const built = floorPlanRoom(plan, 'plan', 'Plan');
    expect(darkRooms(plan, built.entities)).toEqual([false, true, true]);
    // A lamp placed by hand or brought by a prefab lights its room like a generated one.
    expect(darkRooms(plan, [...built.entities, ...light(9)])).toEqual([false, true, false]);
    // A lamp off at the start leaves its room dark.
    expect(darkRooms(plan, [...built.entities, ...light(9, false)])).toEqual([false, true, true]);
  });

  it('une pièce en mode secours, pénombre ou noir est sombre, ses lampes suivent le mode (EX-1)', () => {
    const moded = floorPlanSchema.parse({ ...plan, rooms: plan.rooms.map((room, index) => index === 0 ? { ...room, light: 'emergency' } : index === 1 ? { ...room, lights: true, light: 'dark' } : { ...room, lights: true, light: 'cold' }) });
    const built = floorPlanRoom(moded, 'plan', 'Plan');
    expect(darkRooms(moded, built.entities)).toEqual([true, true, false]);
    const lamps = built.entities.filter(entity => entity.mechanism?.type === 'light');
    // Red cage lamps in the emergency room, tubes in the cold one, none in the pitch dark one.
    const of = (room: string) => lamps.filter(entity => entity.id.startsWith(`plan-light-${room}-`));
    expect(of('atelier').every(entity => entity.color === ROOM_LIGHT_MODES.emergency.color && entity.model === 'cage-lamp')).toBe(true);
    expect(of('atelier').length).toBeGreaterThan(0);
    expect(of('reserve')).toEqual([]);
    expect(of('couloir').every(entity => entity.model === 'twin-tube' && (entity.mechanism as { intensity: number }).intensity === ROOM_LIGHT_MODES.cold.intensity)).toBe(true);
  });

  it('un plan sans aucune lampe n’a pas de pièce sombre : sa lumière est celle du niveau', () => {
    expect(darkRooms(plan, [])).toEqual([false, false, false]);
    expect(darkRooms(plan, light(9, false))).toEqual([false, false, false]);
  });

  it('la lampe du robot y porte son ombre dans tous les profils', () => {
    expect(lampShadowRule({ ambient: 2, sun: false }, undefined, true)).toBe('always');
    expect(lampShadowRule({ ambient: 2, sun: false }, { lampShadow: 'off' }, true)).toBe('never');
    expect(lampShadowRule({ ambient: 2, sun: false }, undefined, false)).toBe('budget');
    const built = floorPlanRoom(plan, 'plan', 'Plan');
    const lit = floorPlanRoom({ ...plan, rooms: plan.rooms.map(room => ({ ...room, lights: true })) }, 'plan', 'Plan');
    for (const profile of ['eco', 'normal', 'fluid'] as const) {
      expect(compileLevel(built).lighting.profiles[profile].lampShadow).toBe(true);
    }
    expect(compileLevel(lit).lighting.profiles.eco.lampShadow).toBe(false);
  });
});
