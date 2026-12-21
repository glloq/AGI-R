// Lots ACT-1 et ACT-2 (greg 2026-12-21) : tri de l'outil « Actionneurs », socles qui viennent avec
// leur objet, nouveaux modèles des commandes, poignées qui tournent seules.
import { beforeAll, describe, expect, it } from 'vitest';
import { kitAssetFor } from '../src/content/asset-kit';
import { EQUIPMENT } from '../src/content/equipment';
import { createPiece, socketCompanion, socketItemFor } from '../src/content/pieces';
import type { Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { buildTemplate } from '../src/content/room-templates';
import { buildKitAsset } from '../src/rendering/kit/build';
import { DECOR_LOTS } from '../src/rendering/kit/decor-index';
import { loadAllKitAssets } from '../src/rendering/kit/decor-lots';

beforeAll(loadAllKitAssets);

const empty = () => buildTemplate('empty', { width: 5, depth: 5, height: 2.5 });

describe('outil « Actionneurs » trié (ACT-1)', () => {
  const values = EQUIPMENT.actuator.models.map(model => model.value);

  it('n’a plus de coffre, de porte à fusible ni d’armoire : seulement les actionneurs', () => {
    for (const gone of ['prefab:model-safe', 'prefab:door-fuse', 'prefab:electric-cabinet', 'socket']) expect(values).not.toContain(gone);
    for (const kept of ['kit:card-reader', 'kit:access-card', 'kit:fuse-box', 'kit:fuse', 'kit:module-dock', 'module', 'kit:emergency-stop']) expect(values).toContain(kept);
    // Lot ACT-4: new actuators on the mechanisms the engine plays.
    for (const added of ['counter', 'kit:pull-handle', 'kit:thumbwheel', 'kit:foot-pedal']) expect(values).toContain(added);
  });

  it('chaque entrée se pose seule dans une salle valide (le socle ne posait rien)', () => {
    for (const value of values.filter(value => !value.startsWith('prefab:'))) {
      const room = empty();
      const piece = createPiece(room, value, 1, 1);
      const companion = socketCompanion(room, piece, 1.4, 1);
      const parsed = roomSchema.safeParse({ ...room, entities: [...room.entities, piece, ...companion ? [companion] : []] });
      expect(parsed.success, `${value} ${parsed.error?.issues[0]?.message ?? ''}`).toBe(true);
    }
  });

  it('un lecteur de carte vient avec sa carte ; un second avec une autre ; une carte libre est prise d’abord', () => {
    let room = empty();
    const reader = createPiece(room, 'kit:card-reader', 1, 1);
    expect(reader.mechanism).toEqual({ type: 'socket', item: 'access-card-1' });
    const card = socketCompanion(room, reader, 1.4, 1)!;
    expect(card.id).toBe('access-card-1');
    expect(kitAssetFor(card)).toBe('access-card');
    expect(card.mechanism?.type).toBe('item');
    room = { ...room, entities: [...room.entities, reader, card] };
    const second = createPiece(room, 'kit:card-reader', 2, 1);
    expect(second.mechanism).toEqual({ type: 'socket', item: 'access-card-2' });
    // A card already in the room and awaited by no reader: the new reader takes it, nothing is added.
    const loose = createPiece(room, 'kit:access-card', 3, 3);
    room = { ...room, entities: [...room.entities, loose] };
    const third = createPiece(room, 'kit:card-reader', 2, 1);
    expect(third.mechanism).toEqual({ type: 'socket', item: loose.id });
    expect(socketCompanion(room, third, 0, 0)).toBeUndefined();
  });

  it('chaque socle attend son objet : fusible, clé, module d’énergie', () => {
    const room = empty();
    expect(socketItemFor(room, 'fuse-box')).toBe('fuse-1');
    expect(socketItemFor(room, 'keyhole')).toBe('key-1');
    expect(socketItemFor(room, 'module-dock')).toBe('power-cell-1');
    // The « Module d'énergie » piece is a power cell: a dock takes it.
    const cell = createPiece(room, 'module', 1, 1);
    expect(kitAssetFor(cell)).toBe('power-cell');
    expect(socketItemFor({ entities: [...room.entities, cell] }, 'module-dock')).toBe(cell.id);
  });
});

describe('nouveaux modèles des commandes (ACT-2)', () => {
  const redrawn = [...DECOR_LOTS[32]!, ...DECOR_LOTS[33]!];

  it('sont légers et tiennent dans leur boîte', () => {
    for (const id of redrawn) {
      const piece = createPiece(empty(), `kit:${id}`) as Entity;
      const { triangles, body, light } = buildKitAsset(id as never, { size: piece.size as [number, number, number], color: piece.color, mechanism: piece.mechanism });
      expect(triangles, id).toBeLessThan(160);
      const half = piece.size.map(value => value / 2 + 1e-6);
      for (const positions of [body.positions, light.positions]) {
        for (let i = 0; i < positions.length; i++) expect(Math.abs(positions[i]!), id).toBeLessThanOrEqual(half[i % 3]!);
      }
    }
  });

  it('les commandes posées prennent le nouveau dessin', () => {
    const room = empty();
    const looks = Object.fromEntries(['switch', 'counter', 'timed-button', 'step-button', 'lever', 'crank', 'selector', 'weight-plate', 'light-sensor', 'facing-sensor', 'module']
      .map(kind => [kind, kitAssetFor(createPiece(room, kind))]));
    expect(looks).toEqual({
      switch: 'switch-box', counter: 'counter-button', 'timed-button': 'timer-button', 'step-button': 'step-button-panel', lever: 'wall-lever', crank: 'wall-crank',
      selector: 'selector-knob', 'weight-plate': 'scale-plate', 'light-sensor': 'photo-sensor', 'facing-sensor': 'aim-target', module: 'power-cell',
    });
  });

  it('levier, manivelle et sélecteur gardent leur poignée à part quand ils tournent', () => {
    for (const id of ['wall-lever', 'wall-crank', 'selector-knob', 'thumbwheel'] as const) {
      const piece = createPiece(empty(), `kit:${id}`);
      const split = buildKitAsset(id, { size: piece.size as [number, number, number], color: piece.color, mechanism: piece.mechanism }, false, true);
      expect(split.turn.triangles, id).toBeGreaterThan(0);
      const whole = buildKitAsset(id, { size: piece.size as [number, number, number], color: piece.color, mechanism: piece.mechanism });
      expect(whole.turn.triangles, id).toBe(0);
      expect(whole.triangles, id).toBe(split.triangles);
    }
  });
});
