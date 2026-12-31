import { expect, test } from 'vitest';
import { kitColliders } from '../src/content/asset-kit';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';
import { contactPatches, patchGeometry, robotCastShadow, standingDecor, staysPut } from '../src/rendering/contact-shadows';
import { castsShadow, markStanding } from '../src/rendering/casts-shadow';
import { kitAssetIds } from '../src/content/asset-kit';
import { kitAssets } from '../src/content/kit-catalog';
import { kitFootprint } from '../src/rendering/kit/footprint';
import { roomSchema } from '../src/content/room-migrations';

const shell = createClosedRoom('c', 'Ombres', { width: 5, depth: 5, height: 2.5 }).entities;
const box = (id: string, position: Entity['position'], size: Entity['size'], extra: Partial<Entity> = {}): Entity =>
  ({ id, label: id, position, size, color: '#888888', solid: true, ...extra }) as Entity;

test('une tache douce sous chaque objet posé, plus sombre et plus large pour un objet haut', () => {
  const crate = box('crate', [0, 0.25, 0], [0.5, 0.5, 0.5]);
  const locker = box('locker', [1.5, 0.9, 1.5], [0.5, 1.8, 0.5]);
  const patches = contactPatches([...shell, crate, locker]);
  const under = (x: number, z: number) => patches.find(patch => patch.x === x && patch.z === z)!;
  // The patch is the footprint itself; its penumbra fades around it.
  expect(under(0, 0)).toMatchObject({ y: 0.004, width: 0.5, depth: 0.5, round: 0, angle: 0 });
  expect(under(0, 0).margin).toBeGreaterThan(0.05);
  expect(under(1.5, 1.5).opacity).toBeGreaterThan(under(0, 0).opacity);
  expect(under(1.5, 1.5).margin).toBeGreaterThan(under(0, 0).margin);
  // Floor and ceiling slabs get none; walls get a band at their base (ambient occlusion).
  expect(patches.some(patch => patch.width > 5.5 && patch.depth > 5.5)).toBe(false);
  expect(patches.filter(patch => patch.width > 4 || patch.depth > 4)).toHaveLength(4);
});

test('un objet sur une table a sa tache sur le plateau ; la table en a sous ses pieds ; rien sous un objet suspendu', () => {
  const size: Entity['size'] = [1.2, 0.75, 0.7];
  const table = box('table', [0, 0.375, 0], size, { model: 'table', colliders: kitColliders('table', size) });
  const lamp = box('lamp', [0.3, 0.85, 0], [0.2, 0.2, 0.2]);
  const vent = box('vent', [0, 1.6, -2.45], [0.4, 0.3, 0.1]);
  const patches = contactPatches([...shell, table, lamp, vent]);
  const onTop = patches.find(patch => patch.x === 0.3)!;
  expect(onTop.y).toBeCloseTo(0.754, 3);
  // Light shade under the top and four darker spots under the legs.
  expect(patches.filter(patch => Math.abs(patch.y - 0.004) < 1e-9 && Math.abs(patch.x) < 0.7 && Math.abs(patch.z) < 0.4)).toHaveLength(5);
  expect(patches.some(patch => Math.abs(patch.y - 1.454) < 0.01)).toBe(false);
  // Play mode keeps only the props that never move.
  expect(contactPatches([...shell, table, lamp], entity => entity.id !== 'lamp').some(patch => patch.x === 0.3)).toBe(false);
});

test('le schéma accepte la lumière principale, les ombres de contact et les reflets', () => {
  const room = createClosedRoom('l', 'Lumière', { width: 4, depth: 4, height: 2.5 });
  const lit = { ...room, lighting: { ambient: 1, sun: true, key: { intensity: 3, azimuth: 90, elevation: 70 }, contact: false, reflections: 0.4, ground: '#223344' } };
  expect(roomSchema.parse(lit).lighting).toMatchObject({ key: { intensity: 3, color: '#fff1db', azimuth: 90, elevation: 70 }, contact: false, reflections: 0.4 });
  expect(roomSchema.safeParse({ ...lit, lighting: { ...lit.lighting, key: { elevation: 5 } } }).success).toBe(false);
  expect(roomSchema.safeParse({ ...lit, lighting: { ...lit.lighting, reflections: 2 } }).success).toBe(false);
});

test('l’ombre du robot s’allonge à l’opposé de la lumière principale, plus longue quand elle est basse', () => {
  const unit = (x: number, y: number, z: number) => { const l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l }; };
  // Light from +X: the shadow goes towards −X.
  const side = robotCastShadow(unit(1, 1, 0))!;
  expect(side.offset[0]).toBeLessThan(0);
  expect(side.offset[1]).toBeCloseTo(0, 9);
  expect(Math.sin(side.angle)).toBeCloseTo(-1, 6);
  const low = robotCastShadow(unit(1, 0.4, 0))!;
  expect(low.length).toBeGreaterThan(side.length);
  // Overhead light: the patch under the chassis is enough.
  expect(robotCastShadow({ x: 0, y: 1, z: 0 })).toBeUndefined();
});

test('les objets mobiles (bloc, ascenseur, porte) ont une ombre qui les suit et s’efface en montant', async () => {
  const { contactMovers, moverOpacity } = await import('../src/rendering/contact-shadows');
  const { createClosedRoom } = await import('../src/content/room-builder');
  const room = createClosedRoom('movers', 'Mobiles', { width: 6, depth: 6, height: 2.4 });
  const entities = [...room.entities,
    { id: 'block', label: 'Bloc', position: [0, 0.14, 0], size: [0.24, 0.28, 0.24], color: '#e1a555', solid: true, mechanism: { type: 'push-block', weight: 2 } },
    { id: 'lift', label: 'Ascenseur', position: [1, 0.03, 0], size: [0.8, 0.06, 0.8], color: '#7ee0a1', solid: true, mechanism: { type: 'elevator', mode: 'auto', travel: 1, speed: 0.4, dwell: 2 } },
    { id: 'door', label: 'Porte', position: [-1, 0.45, 0], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } },
    { id: 'lamp', label: 'Lampe', position: [0, 2, 0], size: [0.2, 0.2, 0.2], color: '#ffffff', solid: false, mechanism: { type: 'lamp' } },
  ] as Parameters<typeof contactMovers>[0];
  const movers = contactMovers(entities);
  expect(movers.map(mover => mover.id).sort()).toEqual(['block', 'door', 'lift']);
  const door = movers.find(mover => mover.id === 'door')!;
  expect(door.rest).toBeCloseTo(0, 6);
  expect(door.support).toBeCloseTo(0, 6);
  expect(moverOpacity(door.opacity, 0)).toBe(door.opacity);
  expect(moverOpacity(door.opacity, 0.75)).toBeCloseTo(door.opacity / 2, 6);
  expect(moverOpacity(door.opacity, 2)).toBe(0);
});

test('l’ombre suit ce qui touche le sol : pieds, base ronde, objet non solide, objet tourné', () => {
  const chair = box('chair', [0, 0.425, 0], [0.45, 0.85, 0.45], { model: 'chair' });
  const barrel = box('barrel', [1.5, 0.4, 0], [0.5, 0.8, 0.5], { model: 'barrel' });
  const cone = box('cone', [-1.5, 0.25, 0], [0.3, 0.5, 0.3], { model: 'traffic-cone', solid: false });
  const turned = box('turned', [0, 0.25, 1.5], [0.5, 0.5, 0.5], { angle: 30 });
  const of = (entity: Entity) => contactPatches([...shell, chair, barrel, cone, turned], other => other === entity);
  // A chair without colliders: its four legs are read from the model, plus a light shade under the seat.
  const legs = of(chair).filter(patch => patch.width < 0.1);
  expect(legs).toHaveLength(4);
  expect(new Set(legs.map(patch => `${Math.sign(patch.x)},${Math.sign(patch.z)}`)).size).toBe(4);
  const shade = of(chair).find(patch => patch.width === 0.45)!;
  expect(shade.opacity).toBeLessThan(legs[0]!.opacity);
  // A thin leg keeps a narrow penumbra.
  expect(legs[0]!.margin).toBeLessThan(0.08);
  // A barrel: one round patch (corner radius = half its side).
  expect(of(barrel)).toHaveLength(1);
  expect(of(barrel)[0]!.round).toBeCloseTo(of(barrel)[0]!.depth / 2, 6);
  // Decor R-01 drives through still stands on the floor.
  expect(of(cone)).toHaveLength(1);
  // A prop turned by a free angle turns its shadow about its own centre.
  expect(of(turned)[0]).toMatchObject({ x: 0, z: 1.5, width: 0.5, depth: 0.5 });
  expect(of(turned)[0]!.angle).toBeCloseTo(Math.PI / 6, 9);
});

test('un quart de tour tourne aussi les pieds ; un pied hors de tout appui n’a pas d’ombre', () => {
  // The reel stands on its two flanges, thin along its own X axis.
  const reel = (yaw: 0 | 1) => box('reel', [0, 0.3, 0], yaw ? [0.6, 0.6, 0.36] : [0.36, 0.6, 0.6], { model: 'cable-reel', yaw });
  const flanges = (entity: Entity) => contactPatches([...shell, entity], other => other === entity).filter(patch => patch.opacity > 0.3);
  expect(flanges(reel(0))).toHaveLength(2);
  expect(flanges(reel(0)).every(patch => patch.width < patch.depth && Math.abs(patch.x) > 0.1)).toBe(true);
  expect(flanges(reel(1)).every(patch => patch.depth < patch.width && Math.abs(patch.z) > 0.1)).toBe(true);
  // A table half over the edge of a platform: only the legs that stand on it are shaded.
  const platform = box('platform', [0, 0.25, 0], [1, 0.5, 2]);
  const table = box('table', [0.5, 0.875, 0], [1.2, 0.75, 0.7], { model: 'table' });
  const standing = contactPatches([...shell, platform, table], other => other === table).filter(patch => patch.width < 0.1);
  expect(standing).toHaveLength(2);
  expect(standing.every(patch => patch.x < 0.5 && Math.abs(patch.y - 0.504) < 1e-9)).toBe(true);
});

test('en jeu, ce qui reste en place garde son ombre : mécanismes fixes oui, objets portés ou poussés non', () => {
  const at = (id: string, extra: Partial<Entity>): Entity => box(id, [0, 0.1, 0], [0.2, 0.2, 0.2], extra);
  expect(staysPut(at('prop', {}))).toBe(true);
  expect(staysPut(at('turned', { angle: 20 }))).toBe(true);
  expect(staysPut(at('terminal', { mechanism: { type: 'terminal', prompt: '?', answers: ['a'] } } as Partial<Entity>))).toBe(true);
  expect(staysPut(at('switch', { mechanism: { type: 'switch', initial: false } } as Partial<Entity>))).toBe(true);
  expect(staysPut(at('item', { mechanism: { type: 'item' } } as Partial<Entity>))).toBe(false);
  expect(staysPut(at('block', { mechanism: { type: 'push-block', weight: 1 } } as Partial<Entity>))).toBe(false);
  expect(staysPut(at('held', { grippable: true }))).toBe(false);
  expect(staysPut(at('hidden', { backstage: true }))).toBe(false);
  // A trigger volume is never drawn: no shadow, in play or in the editor.
  expect(contactPatches([...shell, at('zone', { solid: false, mechanism: { type: 'zone' } } as Partial<Entity>)], entity => entity.id === 'zone')).toHaveLength(0);
  // Nor the end of the level, invisible or marked on its floor (CHOIX-30).
  expect(contactPatches([...shell, at('fin', { solid: false, mechanism: { type: 'exit', locked: false, walk: true } } as Partial<Entity>)], entity => entity.id === 'fin')).toHaveLength(0);
});

test('chaque modèle du kit donne une empreinte au sol dans sa boîte', () => {
  for (const id of kitAssetIds) {
    const size = [...kitAssets[id].size] as [number, number, number];
    const { parts, cover } = kitFootprint(id, { size, color: '#888888' });
    expect(cover, id).toBeGreaterThanOrEqual(0);
    expect(cover, id).toBeLessThanOrEqual(1);
    expect(parts.length, id).toBeLessThanOrEqual(8);
    for (const part of parts) {
      expect(part.width, id).toBeGreaterThan(0);
      expect(part.depth, id).toBeGreaterThan(0);
      expect(Math.abs(part.x) + part.width / 2, id).toBeLessThanOrEqual(size[0] / 2 + 0.011);
      expect(Math.abs(part.z) + part.depth / 2, id).toBeLessThanOrEqual(size[2] / 2 + 0.011);
      expect(part.round, id).toBeLessThanOrEqual(Math.min(part.width, part.depth) / 2 + 1e-9);
    }
  }
  // Read once per model and size.
  expect(kitFootprint('barrel', { size: [0.5, 0.8, 0.5], color: '#888888' })).toBe(kitFootprint('barrel', { size: [0.5, 0.8, 0.5], color: '#888888' }));
});

test('un carré par ombre, tourné comme son objet, pénombre comprise', () => {
  const geometry = patchGeometry([{ x: 1, y: 0.004, z: 2, width: 0.4, depth: 0.2, opacity: 0.5, margin: 0.1, round: 0.5, angle: Math.PI / 2 }]);
  const position = geometry.getAttribute('position');
  expect(geometry.getIndex()!.count).toBe(6);
  // Quarter turn: the long side (0.4 + 2 × 0.1) now runs along Z.
  const xs = [0, 1, 2, 3].map(index => position.getX(index));
  const zs = [0, 1, 2, 3].map(index => position.getZ(index));
  expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(0.4, 6);
  expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(0.6, 6);
  // The corner radius never exceeds the footprint.
  expect(geometry.getAttribute('shape').getZ(0)).toBeCloseTo(0.1, 6);
  expect(geometry.getAttribute('shade').getX(0)).toBe(0.5);
  geometry.dispose();
});

test('un objet non solide posé projette une ombre ; ni une lampe, ni un décor mural, ni un refus explicite', () => {
  const soft = (id: string, position: Entity['position'], extra: Partial<Entity> = {}) => box(id, position, [0.3, 0.4, 0.3], { solid: false, ...extra });
  const table = box('table', [1.5, 0.375, 0], [1.2, 0.75, 0.7]);
  const cone = soft('cone', [0, 0.2, 0], { model: 'traffic-cone' });
  const onTable = soft('monitor', [1.5, 0.95, 0]);
  const vent = soft('vent', [0, 1.6, -2.4]);
  const floorLamp = soft('floor-lamp', [-1.5, 0.2, 0], { mechanism: { type: 'light', kind: 'point', style: 'floor', intensity: 3, range: 5, on: true, angle: 0.6, yaw: 0, pitch: 0 } } as Partial<Entity>);
  const mark = soft('mark', [-1, 0.2, 1], { mechanism: { type: 'decal', facing: '+y', content: 'text', text: 'A' } } as Partial<Entity>);
  const silent = soft('silent', [1, 0.2, 1.5], { castShadow: false });
  const all = [...shell, table, cone, onTable, vent, floorLamp, mark, silent];
  expect(standingDecor(all).map(entity => entity.id).sort()).toEqual(['cone', 'monitor', 'silent']);
  // Unknown to the renderer until the view says so: thumbnails and exports keep the plain rule.
  expect(castsShadow(cone)).toBe(false);
  markStanding(standingDecor(all));
  expect(castsShadow(cone)).toBe(true);
  expect(castsShadow(onTable)).toBe(true);
  expect(castsShadow(vent)).toBe(false);
  expect(castsShadow(floorLamp)).toBe(false);
  // The author's choice wins both ways.
  expect(castsShadow(silent)).toBe(false);
  expect(castsShadow({ ...vent, castShadow: true })).toBe(true);
  expect(castsShadow(table)).toBe(true);
});

test('linteau (RENDU-1b) : aucune ombre de contact sur la porte au-dessous', () => {
  const entities = [
    { id: 'porte', structure: 'door', solid: true, position: [9, 1.05, 1.5], size: [0.06, 2.1, 1], mechanism: { type: 'door' } },
    { id: 'linteau', structure: 'lintel', solid: true, position: [9, 2.45, 1.5], size: [0.15, 0.7, 1.1] },
  ] as unknown as Entity[];
  expect(contactPatches(entities).filter(patch => patch.y > 2)).toEqual([]);
});

test('RENDU-2 : un objet haut étire une ombre légère à l’opposé de la lampe la plus proche ; rien sous une lampe au zénith', () => {
  const locker = box('locker', [1, 0.9, 0], [0.5, 1.8, 0.5]);
  const crate = box('crate', [-1, 0.1, 0], [0.4, 0.2, 0.4]);
  const lamp = { x: 0, y: 2.4, z: 0 };
  const towards = (at: readonly [number, number, number]) => {
    const v = { x: lamp.x - at[0], y: lamp.y - at[1], z: lamp.z - at[2] };
    const n = Math.hypot(v.x, v.y, v.z);
    return { x: v.x / n, y: v.y / n, z: v.z / n };
  };
  const without = contactPatches([...shell, locker, crate]);
  const patches = contactPatches([...shell, locker, crate], undefined, towards);
  // One more patch: the locker's cast; the low crate and the walls get none.
  expect(patches).toHaveLength(without.length + 1);
  const cast = patches.find(patch => patch.x > 1 && patch.x < 2)!;
  expect(cast).toBeDefined();
  // Away from the lamp (towards +X), longer than the footprint, lighter than the contact patch.
  expect(cast.x).toBeGreaterThan(1);
  expect(cast.depth).toBeGreaterThan(0.5);
  expect(cast.opacity).toBeLessThan(without.find(patch => patch.x === 1)!.opacity);
  expect(Math.abs(Math.sin(cast.angle))).toBeCloseTo(1, 5);
  // A lamp right above: no stretch.
  const above = contactPatches([...shell, locker], undefined, () => ({ x: 0, y: 1, z: 0 }));
  expect(above).toHaveLength(contactPatches([...shell, locker]).length);
});
