// Lot PROJ-1 (greg 2026-12-21, docs/135) : projecteurs d’images et de vidéos, toiles, animations.
import { describe, expect, it } from 'vitest';
import { EQUIPMENT, equipmentOf } from '../src/content/equipment';
import { createPiece, pieceMount } from '../src/content/pieces';
import { CANVASES, defaultProjection, PROJECTORS, projectorIds } from '../src/content/projectors';
import { turnEntity } from '../src/content/room-edit';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity } from '../src/content/room';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { clipIds, CLIP_RANGE } from '../src/content/screen-clips';
import { projectionWords, withProjectorModel } from '../src/apps/projector-panel';
import { aimProjector, projectedPicture, projectorLit } from '../src/runtime/projected-picture';
import { screenKey } from '../src/runtime/console-screen';
import { changesAlone, flatScreenView } from '../src/runtime/zia-screen';
import { buildKitAsset, KIT_TRIANGLE_BUDGET } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { World } from '../src/runtime/world';

const box = (id: string, position: [number, number, number], size: [number, number, number], extra: object = {}) =>
  ({ id, label: id, position, size, color: '#808080', solid: true, ...extra }) as Entity;
/** A closed room of 6 × 2.6 × 6 m, its floor at 0. */
const shell = [
  box('sol', [0, -0.05, 0], [6, 0.1, 6]), box('plafond', [0, 2.65, 0], [6, 0.1, 6]),
  box('nord', [0, 1.3, -3.05], [6, 2.6, 0.1]), box('sud', [0, 1.3, 3.05], [6, 2.6, 0.1]),
  box('ouest', [-3.05, 1.3, 0], [0.1, 2.6, 6]), box('est', [3.05, 1.3, 0], [0.1, 2.6, 6]),
];
const projector = (model: string, position: [number, number, number], extra: object = {}) =>
  ({ ...createPiece({ entities: [] }, `projector:${model}`), id: 'proj', position, ...extra }) as Entity;
const roomOf = (entities: readonly Entity[], extra: object = {}) => ({ schemaVersion: ROOM_SCHEMA_VERSION, id: 'salle', title: 'Salle', spawn: [2, 0, -2], lighting: { ambient: 1 }, entities: [...shell, ...entities], links: [], ...extra });

describe('image projetée (PROJ-1)', () => {
  it('tombe droite sur le mur d’en face, à la largeur demandée, sans dépasser le plafond ni le sol', () => {
    const found = projectedPicture(shell, projector('ceiling-projector', [0, 2.3, 0]))!;
    expect(found.surface).toBe('sud');
    expect(found.normal).toEqual([0, 0, -1]);
    expect(found.width).toBeCloseTo(2);
    expect(found.height).toBeCloseTo(2 * 9 / 16);
    expect(found.center[2]).toBeCloseTo(3 - 0.012);
    expect(found.center[1] + found.height / 2).toBeLessThanOrEqual(2.6 - 0.03);
    // Facing the picture (looking to +z), its right is −x.
    expect(found.right[0]).toBeCloseTo(-1);
  });

  it('se rétrécit quand elle est plus grande que le mur, et se décale au-dessus d’un meuble', () => {
    const wide = projectedPicture(shell, projector('desk-projector', [0, 1, 0], { projection: { width: 8, pitch: 0 } }))!;
    expect(wide.height).toBeLessThanOrEqual(2.6);
    expect(wide.width / wide.height).toBeCloseTo(16 / 9);
    const shelf = box('buffet', [0, 0.45, 2.8], [4, 0.9, 0.4]);
    const over = projectedPicture([...shell, shelf], projector('desk-projector', [0, 1, 0], { projection: { width: 2, pitch: 0 } }))!;
    expect(over.surface).toBe('sud');
    expect(over.center[1] - over.height / 2).toBeGreaterThan(0.9);
  });

  it('se cadre seule sur une toile, au format choisi', () => {
    const screen = { ...createPiece({ entities: [] }, 'kit:projection-screen'), id: 'toile', position: [0.4, 1.4, 2.9], yaw: 2 } as Entity;
    const found = projectedPicture([...shell, screen], projector('film-projector', [0, 1.2, 0], { projection: { width: 5, pitch: 0, format: '4:3' } }))!;
    expect(found.surface).toBe('toile');
    expect(found.center[0]).toBeCloseTo(0.4);
    expect(found.center[1]).toBeCloseTo(1.4);
    expect(found.height).toBeCloseTo(CANVASES['projection-screen'].height * screen.size[1]);
    expect(found.width / found.height).toBeCloseTo(4 / 3);
    // On the cloth of the tripod canvas, not on the front of the box that holds its feet.
    const tripod = { ...createPiece({ entities: [] }, 'kit:tripod-canvas'), id: 'trepied', position: [0, 1, 2] } as Entity;
    const cloth = projectedPicture([...shell, { ...tripod, yaw: 2 }], projector('film-projector', [0, 1.2, -1]))!;
    expect(cloth.surface).toBe('trepied');
    expect(Math.abs(cloth.center[2] - 2)).toBeLessThan(0.04);
  });

  it('se pose au sol, le haut de l’image du côté opposé au projecteur', () => {
    const found = projectedPicture(shell, projector('wall-projector', [0, 1.9, -2.8]))!;
    expect(found.surface).toBe('sol');
    expect(found.up[2]).toBeCloseTo(1);
    expect(found.center[1]).toBeCloseTo(0.012);
  });

  it('traverse ce qui bouge (porte) et ne donne rien sans surface', () => {
    const door = box('porte', [0, 1, 1.5], [1, 2, 0.1], { mechanism: { type: 'door', travel: [0, 2, 0] } });
    expect(projectedPicture([...shell, door], projector('desk-projector', [0, 1, 0], { projection: { width: 1, pitch: 0 } }))!.surface).toBe('sud');
    expect(projectedPicture([], projector('desk-projector', [0, 1, 0]))).toBeUndefined();
    expect(projectionWords([], projector('desk-projector', [0, 1, 0]))).toContain('Rien ne reçoit');
  });

  it('« Viser » tourne l’appareil et incline sa lentille vers le point cliqué', () => {
    for (const target of [[3, 1.8, 1], [-2, 0.5, 3], [-3, 1.2, -1], [1, 1.5, -3]] as const) {
      const aimed = aimProjector(projector('pocket-projector', [0, 1, 0]), target);
      expect(Math.abs(aimed.angle ?? 0)).toBeLessThanOrEqual(45);
      const found = projectedPicture(shell, { ...aimed, projection: { ...aimed.projection!, width: 0.4 } })!;
      expect(Math.hypot(...found.center.map((value, axis) => value - target[axis]!))).toBeLessThan(0.12);
    }
  });
});

describe('projecteurs du Lab et du jeu (PROJ-1)', () => {
  it('l’outil « Projecteurs » pose 7 appareils qui projettent déjà, et 2 toiles', () => {
    const models = EQUIPMENT.projector.models;
    expect(models.map(model => model.value)).toHaveLength(projectorIds.length + 2);
    for (const { value } of models) {
      const piece = createPiece({ entities: [] }, value);
      expect(() => roomSchema.parse(roomOf([{ ...piece, position: [0, 1.2, 0] }])), value).not.toThrow();
      if (value.startsWith('projector:')) expect(piece.projection).toEqual(defaultProjection(value.slice(10) as never));
    }
    expect([pieceMount('projector:ceiling-projector'), pieceMount('projector:wall-projector'), pieceMount('projector:film-projector'), pieceMount('kit:projection-screen')]).toEqual(['ceiling', 'wall', 'floor', 'wall']);
    const items = equipmentOf(roomOf([projector('desk-projector', [0, 1, 0], { screen: { show: 'clip', clip: 'radar' } })]) as never, 'projector');
    expect(items).toMatchObject([{ id: 'proj', tags: ['Animation : Radar'] }]);
  });

  it('le schéma refuse une projection ailleurs que sur un projecteur, une animation sans nom ; il accepte les scores projetés', () => {
    const parse = (entity: object) => roomSchema.safeParse(roomOf([entity as Entity])).success;
    expect(parse(projector('desk-projector', [0, 1, 0]))).toBe(true);
    expect(parse(box('x', [0, 1, 0], [0.2, 0.2, 0.2], { projection: { width: 1, pitch: 0 } }))).toBe(false);
    expect(parse(projector('desk-projector', [0, 1, 0], { screen: { show: 'scores' } }))).toBe(true);
    expect(parse(projector('desk-projector', [0, 1, 0], { screen: { show: 'clip' } }))).toBe(false);
    // Commanded, it keeps its free angle; another mechanism still turns by quarters.
    const turned = turnEntity(projector('desk-projector', [0, 1, 0], { mechanism: { type: 'lamp' } }), 20);
    expect(turned.angle).toBe(20);
    expect(parse(turned)).toBe(true);
  });

  it('« Sur commande » : éteint, puis allumé par l’interrupteur relié', () => {
    const button = { ...createPiece({ entities: [] }, 'kit:wall-switch'), id: 'bouton', position: [2, 0.4, -1.8] } as Entity;
    const lamp = projector('desk-projector', [0, 1, 0], { mechanism: { type: 'lamp' } });
    const world = new World(roomSchema.parse(roomOf([lamp, button], { links: [{ from: 'bouton', to: 'proj', input: 'in' }] })));
    const lit = () => projectorLit(lamp, id => world.active(id));
    world.step(0, 0, 1 / 30);
    expect(lit()).toBe(false);
    expect(world.interact('bouton')).toBe(true);
    world.step(0, 0, 1 / 30);
    expect(lit()).toBe(true);
    expect(projectorLit({ id: 'x' } as never, () => false)).toBe(true);
  });

  it('changer d’aspect garde l’image, le format et l’appui', () => {
    const desk = projector('desk-projector', [0, 0.81, 0], { yaw: 1, size: [0.28, 0.12, 0.34], projection: { width: 3, pitch: 12, format: '1:1' } });
    const film = withProjectorModel(desk, 'film-projector');
    expect(film.position[1] - film.size[1] / 2).toBeCloseTo(0.75);
    expect(film.projection).toEqual({ width: 3, pitch: 12, format: '1:1' });
    expect(film.screen).toEqual(desk.screen);
    expect(withProjectorModel(desk, 'wall-projector').projection!.pitch).toBe(PROJECTORS['wall-projector'].pitch);
  });

  it('une animation change d’image à pas entiers, seulement près du robot', () => {
    const entity = projector('desk-projector', [0, 1, 0], { screen: { show: 'clip', clip: 'stars' } });
    const key = (seconds: number) => screenKey(flatScreenView(entity, [0, 0, 1], seconds));
    expect(key(1)).toBe(key(1.1));
    expect(key(1)).not.toBe(key(1.13));
    expect(changesAlone(entity, [0, 0, 1])).toBe(true);
    expect(changesAlone(entity, [CLIP_RANGE + 1, 0, 0])).toBe(false);
    expect(clipIds).toHaveLength(9);
  });

  it('chaque modèle tient dans sa boîte (5 % au plus, comme le pack) et reste léger', async () => {
    const ids = ['desk-projector', 'pocket-projector', 'carousel-projector', 'film-projector', 'wall-projector', 'projection-screen', 'tripod-canvas'] as const;
    await loadKitAssets(ids);
    for (const id of ids) {
      const piece = createPiece({ entities: [] }, `kit:${id}`);
      const built = buildKitAsset(id, { size: piece.size as [number, number, number], color: piece.color });
      const triangles = built.body.triangles + built.light.triangles;
      expect(triangles, id).toBeLessThanOrEqual(KIT_TRIANGLE_BUDGET);
      // The Lab may build it with its hidden faces: within the budget too.
      expect(() => buildKitAsset(id, { size: piece.size as [number, number, number], color: piece.color }, true), id).not.toThrow();
      for (const part of [built.body, built.light]) {
        if (!part.triangles) continue;
        const geometry = part.geometry()!;
        geometry.computeBoundingBox();
        const bounds = geometry.boundingBox!;
        if (bounds.isEmpty()) continue;
        for (const [axis, half] of piece.size.map(value => value / 2 * 1.05 + 1e-6).entries()) {
          expect(Math.max(bounds.max.getComponent(axis), -bounds.min.getComponent(axis)), `${id} axe ${axis}`).toBeLessThanOrEqual(half);
        }
      }
    }
  });
});
