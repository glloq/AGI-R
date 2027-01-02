// Lot FENETRES-1 (docs/259) : les fenêtres du plan, de ce que l'auteur choisit à ce que le jeu reçoit.
import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { demoRoom } from '../src/content/demos/demo-kit';
import { ROOM_THEMES } from '../src/content/floor-plan-data';
import { checkFloorPlan, floorPlanRoom, leadsNowhere, openingKindsFor } from '../src/content/floor-plan';
import { interpretStroke } from '../src/content/floor-plan-ops';
import { withoutOpening } from '../src/content/plan-openings';
import { gameLevel } from '../src/content/game-export';
import { floorPlanSchema, type FloorPlan, type FloorPlanInput, type Room } from '../src/content/room';
import { RoomSight } from '../src/content/room-sight';
import { moveOpening } from '../src/content/room-stack';
import { throughGlass, WINDOW_LOOKS, WINDOW_LOOK_SPECS, WINDOW_VIEWS, WINDOW_VIEW_SPECS } from '../src/content/windows';
import { spills } from '../src/rendering/room-mask';
import { visuals } from '../src/rendering/visuals';

type Door = NonNullable<FloorPlanInput['doors']>[number];
const make = (id: string, x: number, width: number, light: 'warm' | 'dark' = 'warm') => ({ id, label: id, x, z: 0, width, depth: 5, theme: 'office' as const, floor: ROOM_THEMES.office.floor, ceiling: ROOM_THEMES.office.ceiling, walls: ROOM_THEMES.office.walls, light });
const planOf = (doors: Door[], east: 'warm' | 'dark' = 'warm') => floorPlanSchema.parse({ version: 1, height: 2.8, wall: 0.15, rooms: [make('ouest', 0, 5), make('est', 5, 4, east)], doors });
const between = (more: Partial<Door> = {}): Door => ({ id: 'vitre', x: 5, z: 2.5, kind: 'window', width: 1.2, height: 1.1, ...more });
const outside = (more: Partial<Door> = {}): Door => ({ id: 'dehors', x: 2.5, z: 0, kind: 'window', width: 1.2, height: 1.1, ...more });
const entity = (plan: FloorPlan, id: string) => floorPlanRoom(plan, 'essai', 'Essai').entities.find(item => item.id === id);

describe('fenêtres du plan (docs/259)', () => {
  it('une allège dessous, un linteau dessus, la fenêtre entre les deux', () => {
    const plan = planOf([outside({ sill: 1 })]);
    expect(checkFloorPlan(plan)).toEqual([]);
    const [window, sill, lintel] = ['plan-door-dehors', 'plan-sill-dehors', 'plan-lintel-dehors'].map(id => entity(plan, id)!);
    expect(sill).toMatchObject({ structure: 'wall', solid: true });
    expect(sill!.size[1]).toBeCloseTo(1);
    expect(window).toMatchObject({ solid: true, window: { look: 'plain', view: 'day' } });
    expect(window!.position[1]).toBeCloseTo(1.55);
    expect(lintel!.position[1] - lintel!.size[1] / 2).toBeCloseTo(2.1);
    // Nothing opens it, nothing walks through it.
    expect(window!.mechanism).toBeUndefined();
  });

  it('la vue peinte seulement quand rien n’est derrière', () => {
    expect(entity(planOf([between({ view: 'night' })]), 'plan-door-vitre')!.window).toEqual({ look: 'plain' });
    const plan = planOf([outside({ view: 'night', pane: 'bay', sill: 0.15, height: 2, tint: '#3a8fd8' })]);
    expect(leadsNowhere(plan, plan.doors[0]!)).toBe(true);
    expect(entity(plan, 'plan-door-dehors')!.window).toEqual({ look: 'bay', view: 'night', glass: '#3a8fd8' });
  });

  it.each(WINDOW_LOOKS)('le modèle « %s » tient dans un mur de pièce à sa taille de départ', look => {
    const { width, height, sill, frame } = WINDOW_LOOK_SPECS[look];
    expect(checkFloorPlan(planOf([outside({ pane: look, width, height, sill, frame })]))).toEqual([]);
  });

  it('une fenêtre plus haute que le mur, ou sur une autre ouverture, est refusée avec son nom', () => {
    expect(checkFloorPlan(planOf([outside({ sill: 2.5 })])).join()).toContain('La fenêtre 1');
    expect(checkFloorPlan(planOf([outside(), outside({ id: 'porte', kind: 'passage', x: 3, height: 2.1 })])).join()).toContain('chevauche');
  });

  it('jamais proposée à la place d’une porte, ni l’inverse', () => {
    expect(openingKindsFor(true, 'window')).toEqual(['window']);
    for (const nowhere of [true, false]) expect(openingKindsFor(nowhere, 'door')).not.toContain('window');
  });

  it('posée d’un clic, déplacée et montée, puis retirée : le mur revient', () => {
    const empty = planOf([]);
    const posed = interpretStroke(empty, [2.5, 0], [2.5, 0], { step: 0.1, reach: 0.4, click: 0.1, opening: 'window', width: 1.2, window: { height: 1.1, sill: 0.9, pane: 'panes', frame: 'dark', view: 'dusk' } });
    if (posed.kind !== 'opening') throw new Error(JSON.stringify(posed));
    const door = posed.plan.doors[0]!;
    expect(door).toMatchObject({ id: 'fenetre-1', kind: 'window', pane: 'panes', view: 'dusk', sill: 0.9 });
    const moved = moveOpening(posed.plan, door.id, 0, [5, 2], 0.1, 1.3);
    if ('reason' in moved) throw new Error(moved.reason);
    expect(moved.plan.doors[0]).toMatchObject({ id: 'fenetre-1', x: 5, z: 2, sill: 1.3, pane: 'panes', view: 'dusk' });
    expect(floorPlanRoom(withoutOpening(moved.plan, door.id), 'a', 'A').entities.map(item => item.id)).toEqual(floorPlanRoom(empty, 'a', 'A').entities.map(item => item.id));
  });
});

describe('lumière et vue à travers une fenêtre', () => {
  const room = (doors: Door[], east: 'warm' | 'dark' = 'warm') => demoRoom(planOf(doors, east) as unknown as FloorPlanInput, 'vue', 'Vue', { spawn: [1, 0, 1], entities: () => [] });

  it('la lumière entre dans la pièce sombre, à la hauteur et dans la couleur de la vitre', () => {
    const light = (door: Door) => spills(planOf([door], 'dark'), [false, true]);
    const [clear] = light(between());
    expect(clear).toMatchObject({ room: 2 });
    expect(clear!.y).toBeCloseTo(1.45);
    expect(clear!.leaf).toBeUndefined();
    const [blue] = light(between({ tint: '#3a8fd8' }));
    expect(blue!.tint[2] / blue!.tint[0]).toBeGreaterThan(2 * clear!.tint[2] / clear!.tint[0]);
  });

  it('une vue éclaire une pièce sombre, selon son heure ; le noir, rien', () => {
    const dark = (view: Door['view']) => spills(planOf([outside({ x: 7, view })], 'dark'), [false, true]);
    const [day, night] = [dark('day')[0]!, dark('night')[0]!];
    expect(day.room).toBe(2);
    expect(day.tint[0]).toBeGreaterThan(night.tint[0] * 3);
    expect(dark('dark')).toEqual([]);
    // Nothing added in a lit room: it is as bright already.
    expect(spills(planOf([outside()]), [false, false])).toEqual([]);
  });

  it('on voit la pièce derrière, sauf par un verre dépoli ; une vue ne montre pas le dehors', () => {
    const inner = (door: Door) => {
      const made = room([door]);
      return new RoomSight({ floorPlan: made.floorPlan!, entities: made.entities }) as unknown as { links: { leaves?: string[] }[]; outward: unknown[] };
    };
    const open = (door: Door) => inner(door).links.map(link => link.leaves);
    expect(open(between())).toEqual([undefined]);
    expect(open(between({ pane: 'frosted' }))).toEqual([['plan-door-vitre']]);
    expect(inner(outside()).outward).toEqual([]);
  });

  it('le verre teinte sans éteindre', () => {
    expect(throughGlass([1, 1, 1], undefined)).toEqual([1, 1, 1]);
    const red = throughGlass([1, 1, 1], '#d84a3a');
    expect(red[0]).toBeCloseTo(1);
    expect(red[2]).toBeLessThan(0.5);
  });

  it('le jeu publié garde la fenêtre, et seul un niveau qui en a charge leur dessin', () => {
    const game = gameLevel(room([between({ tint: '#3a8fd8', sill: 1.1 })], 'dark')).room;
    expect(game.entities.find(item => item.id === 'plan-door-vitre')!.window).toEqual({ look: 'plain', glass: '#3a8fd8' });
    expect(game.floorPlan!.doors[0]).toMatchObject({ kind: 'window', sill: 1.1, tint: '#3a8fd8' });
    const needs = (made: Room) => visuals.usedBy(made).includes('windows');
    expect(needs(game)).toBe(true);
    expect(needs(room([]))).toBe(false);
  });

  it('chaque modèle et chaque vue a son nom', () => {
    expect(new Set(WINDOW_LOOKS.map(look => WINDOW_LOOK_SPECS[look].label)).size).toBe(WINDOW_LOOKS.length);
    expect(new Set(WINDOW_VIEWS.map(view => WINDOW_VIEW_SPECS[view].label)).size).toBe(WINDOW_VIEWS.length);
  });
});
