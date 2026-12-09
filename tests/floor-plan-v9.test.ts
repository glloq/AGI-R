import { describe, expect, it } from 'vitest';
import { applyFloorPlan, checkFloorPlan, floorPlanEntities, floorPlanLinks, floorPlanRoom, officeFloorPlan, roomLights, singleRoomPlan, THEME_LIGHTS } from '../src/content/floor-plan';
import { floorPlanSchema, type Entity } from '../src/content/room';

const office = officeFloorPlan();
const withDoor = (kind: 'door' | 'sliding' | 'passage', auto = true) =>
  floorPlanSchema.parse({ ...office, doors: office.doors.map(door => door.id === 'porte-pause' ? { ...door, kind, auto } : door) });

describe('plan v9 : piliers, lumières, portes automatiques, tableaux', () => {
  it('un pilier va du sol au plafond dans sa pièce ; hors pièce ou contre un mur, il est refusé', () => {
    const plan = floorPlanSchema.parse({ ...singleRoomPlan(6, 5), pillars: [{ id: 'p1', x: 0, z: 0, size: 0.4 }] });
    expect(checkFloorPlan(plan)).toEqual([]);
    const pillar = floorPlanEntities(plan).find(entity => entity.id === 'plan-pillar-p1')!;
    expect(pillar).toMatchObject({ structure: 'pillar', solid: true, size: [0.4, plan.height, 0.4] });
    expect(checkFloorPlan({ ...plan, pillars: [{ id: 'p2', x: 2.9, z: 0, size: 0.4 }] })[0]).toMatch(/pilier/);
    expect(checkFloorPlan({ ...plan, pillars: [{ id: 'p3', x: 9, z: 0, size: 0.4 }] })[0]).toMatch(/pilier/);
  });

  it('une pièce éclairée reçoit des lumières au style de son thème, selon sa surface', () => {
    const lit = floorPlanSchema.parse({ ...office, rooms: office.rooms.map(room => room.id === 'couloir' || room.id === 'pause' ? { ...room, lights: true, theme: room.id === 'pause' ? 'break' : 'corridor' } : room) });
    const lights = roomLights(lit);
    const corridor = lights.filter(light => light.id.startsWith('plan-light-couloir-'));
    // 16 × 2 m = 32 m²: about one light per 9 m².
    expect(corridor.length).toBe(4);
    expect(corridor[0]!.mechanism).toMatchObject({ type: 'light', style: THEME_LIGHTS.corridor.style, intensity: THEME_LIGHTS.corridor.intensity });
    expect(lights.find(light => light.id.startsWith('plan-light-pause-'))!.mechanism).toMatchObject({ style: 'bulb' });
    expect(lights.every(light => light.structure === 'light' && light.mechanism?.type === 'light' && light.mechanism.shadows === false)).toBe(true);
    // Shadows asked for the level: one light per room casts them.
    const shaded = roomLights({ ...lit, ambience: { level: 0.8, shadows: true } });
    expect(shaded.filter(light => light.mechanism?.type === 'light' && light.mechanism.shadows).length).toBe(2);
    expect(checkFloorPlan(lit)).toEqual([]);
  });

  it('une porte s’ouvre à l’approche du robot ; une porte commandée par l’auteur garde son signal', () => {
    const plan = withDoor('door');
    const zone = floorPlanEntities(plan).find(entity => entity.id === 'plan-zone-porte-pause')!;
    expect(zone).toMatchObject({ structure: 'trigger', solid: false, mechanism: { type: 'zone' } });
    expect(floorPlanLinks(plan)).toContainEqual({ from: 'plan-zone-porte-pause', to: 'plan-door-porte-pause' });
    const room = floorPlanRoom(plan, 'etage', 'Étage');
    expect(room.links).toContainEqual(expect.objectContaining({ from: 'plan-zone-porte-pause', to: 'plan-door-porte-pause' }));
    // The author wires a switch to the door: re-applying the plan keeps it and drops the zone.
    const lever = { id: 'lever', label: 'Levier', solid: false, position: [2, 1, 2], size: [0.1, 0.1, 0.1], color: '#ffffff', mechanism: { type: 'switch', initial: false } } as Entity;
    const wired = { ...room, entities: [...room.entities, lever], links: [...room.links.filter(link => link.to !== 'plan-door-porte-pause'), { from: 'lever', to: 'plan-door-porte-pause', input: 'in' }] };
    const again = applyFloorPlan(wired as never, plan);
    expect(again.links.filter(link => link.to === 'plan-door-porte-pause').map(link => link.from)).toEqual(['lever']);
    expect(again.entities.some(entity => entity.id === 'plan-zone-porte-pause')).toBe(false);
    // A passage has no leaf, so no approach volume; neither has a door opened by a signal.
    expect(floorPlanLinks(withDoor('passage'))).not.toContainEqual(expect.objectContaining({ to: 'plan-door-porte-pause' }));
    expect(floorPlanLinks(withDoor('door', false))).not.toContainEqual(expect.objectContaining({ to: 'plan-door-porte-pause' }));
  });

  it('les tableaux d’une ouverture prennent la finition d’une pièce, pas le béton extérieur', () => {
    const plan = withDoor('passage');
    const walls = floorPlanEntities(plan).filter(entity => entity.structure === 'wall');
    // The two pieces of wall on each side of the break room's opening (z = 1, x around 2).
    const jambs = walls.filter(wall => Math.abs(wall.position[2] - 1) < 1e-6 && wall.position[0] > 0 && wall.position[0] < 4);
    expect(jambs.length).toBeGreaterThan(0);
    for (const wall of jambs) {
      const faces = wall.surface?.faces ?? {};
      for (const end of ['west', 'east'] as const) {
        const face = faces[end];
        if (face) expect(face.material).not.toBe('concrete');
      }
      expect(Object.keys(faces)).toEqual(expect.arrayContaining(['west', 'east']));
    }
  });
});

describe('budget de lumières qui suit le robot', () => {
  it('les lumières de la pièce du robot prennent les créneaux, groupe par groupe, sans changer les nombres', async () => {
    const { followPlan, planLights } = await import('../src/content/light-budget');
    const lights = [
      { clue: false, wantsShadow: false, group: 'point|false' },
      { clue: false, wantsShadow: false, group: 'point|false' },
      { clue: false, wantsShadow: true, group: 'point|true' },
      { clue: false, wantsShadow: true, group: 'point|true' },
      { clue: true, wantsShadow: true, group: 'spot|true' },
    ];
    const base = planLights(lights, 'fluid', false);
    // Far from the first lights: the second of each group takes the slots of the first.
    const next = followPlan(lights, base, [10, 1, 10, 1, 50]);
    const count = (values: readonly boolean[], group: string) => values.filter((value, index) => value && lights[index]!.group === group).length;
    for (const group of ['point|false', 'point|true', 'spot|true']) {
      expect(count(next.enabled, group)).toBe(count(base.enabled, group));
      expect(count(next.casting, group)).toBe(count(base.casting, group));
    }
    const eco = planLights(lights, 'eco', false);
    const near = followPlan(lights, eco, [10, 1, 10, 1, 50]);
    expect(near.enabled).toEqual([false, false, false, false, true]);
    // Normal draws like Qualité (ADR 0144): the four lamps per pixel. Éco: the lamps without a
    // shadow are lit at the vertices (docs/engine/22), the dynamic slot goes to a shadowed lamp.
    const four = planLights(lights.slice(0, 4), 'normal', false);
    expect(four.enabled).toEqual([true, true, true, true]);
    expect(four.fixed).toEqual([false, false, false, false]);
    expect(followPlan(lights.slice(0, 4), four, [10, 1, 10, 1]).enabled).toEqual([true, true, true, true]);
    const one = planLights(lights.slice(0, 4), 'eco', false);
    expect(one.enabled).toEqual([false, false, true, false]);
    const followed = followPlan(lights.slice(0, 4), one, [10, 1, 10, 1]);
    // The one dynamic slot goes to the nearest lamp of its group; the other three stay lit, fixed.
    expect(followed.enabled).toEqual([false, false, false, true]);
    expect(followed.fixed).toEqual([true, true, true, false]);
  });
});

describe('porte automatique en jeu', () => {
  it('le battant s’ouvre quand le robot approche et reste fermé de loin', async () => {
    const { PLAN_PRESETS } = await import('../src/content/floor-plan-presets');
    const { World } = await import('../src/runtime/world');
    const plan = PLAN_PRESETS.find(preset => preset.id === 'lab')!.make();
    const room = floorPlanRoom(plan, 'labo', 'Laboratoire');
    // The airlock door is at x = −3 (wall along Z): its approach volume spans 0.9 m on each side.
    const near = new World({ ...room, spawn: [-3.6, 0, 0] });
    for (let t = 0; t < 0.5; t += 1 / 30) near.drive(0, 0, 1 / 30);
    expect(near.active('plan-zone-porte-sas')).toBe(true);
    expect(near.active('plan-door-porte-sas')).toBe(true);
    const far = new World({ ...room, spawn: [-5.2, 0, 0] });
    for (let t = 0; t < 0.5; t += 1 / 30) far.drive(0, 0, 1 / 30);
    expect(far.active('plan-door-porte-sas')).toBe(false);
  });
});
