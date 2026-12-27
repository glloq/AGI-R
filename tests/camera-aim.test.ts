import { describe, expect, it } from 'vitest';
import { cameraAimSegments, cameraMountBoxes, coneColour, hasBracket } from '../src/content/camera-aim';
import { tiltRange } from '../src/runtime/surveillance';

const camera = { type: 'security-camera', range: 4, halfAngle: 0.35, yaw: 0, pitch: 0.5, sweep: 0.8, period: 8, track: true, cone: true } as const;

describe('caméras du Lab (lot CM-1)', () => {
  it('pose un socle de deux pavés derrière et sous la tête', () => {
    const boxes = cameraMountBoxes([0.14, 0.12, 0.3]);
    expect(boxes).toHaveLength(2);
    // The plate stands at the back of the box (the wall), the arm under the head up to its pivot.
    expect(boxes[0]!.centre[2]).toBeLessThan(-0.15);
    expect(boxes[1]!.centre[1] + boxes[1]!.size[1] / 2).toBeLessThanOrEqual(-0.06 + 1e-9);
    expect(boxes[1]!.centre[2] + boxes[1]!.size[2] / 2).toBeCloseTo(0, 6);
  });

  it('ne double pas le support du kit des anciennes caméras', () => {
    expect(hasBracket({ position: [0, 1.6, 0.1], size: [0.14, 0.12, 0.3] }, [{ model: 'camera-bracket', position: [0, 1.44, 0.05] }])).toBe(true);
    expect(hasBracket({ position: [0, 1.6, 0.1], size: [0.14, 0.12, 0.3] }, [{ model: 'camera-bracket', position: [2, 1.44, 0] }])).toBe(false);
  });

  it('borne le haut-bas du suivi autour de l’inclinaison, ou le laisse libre', () => {
    expect(tiltRange({ pitch: 0.5 })).toEqual([0, 1.4]);
    expect(tiltRange({ pitch: 0.5, tilt: 0.2 })).toEqual([0.3, 0.7]);
    expect(tiltRange({ pitch: 1.3, tilt: 0.5 })).toEqual([0.8, 1.4]);
  });

  it('trace le champ, le balayage et le haut-bas dans la vue de l’éditeur', () => {
    const lines = cameraAimSegments({ position: [0, 2, 0] }, camera);
    const sweep = lines.filter(line => line.color[0] === 1 && line.color[1] === 0.72);
    expect(sweep.length).toBe(3);
    // A fixed camera that does not follow: only its aim and its field.
    expect(cameraAimSegments({ position: [0, 2, 0] }, { ...camera, sweep: 0, track: false })).toHaveLength(6);
    // Every point is within the range of the lens.
    for (const { points } of lines) for (let i = 0; i < points.length; i += 3) {
      expect(Math.hypot(points[i]!, points[i + 1]! - 2, points[i + 2]!)).toBeLessThanOrEqual(4 + 1e-9);
    }
  });

  it('colore le champ selon le réglage, rouge par défaut', () => {
    expect(coneColour({})).toBe('#ff3b30');
    expect(coneColour({ coneColor: 'blue' })).toBe('#4aa8ff');
  });
});

describe('styles de caméra (CAMERAS-2)', () => {
  it('pose une caméra boule au mur et un dôme tournant au plafond, qui voient R-01', async () => {
    const { createPiece, pieceMount } = await import('../src/content/pieces');
    const { appearanceChoices } = await import('../src/content/catalog-sections');
    const { EQUIPMENT } = await import('../src/content/equipment');
    expect(EQUIPMENT.camera.models.map(model => model.value)).toEqual(['security-camera', 'kit:ball-camera', 'kit:ptz-dome']);
    expect(pieceMount('kit:ball-camera')).toBe('wall');
    expect(pieceMount('kit:ptz-dome')).toBe('ceiling');
    for (const choice of ['kit:ball-camera', 'kit:ptz-dome']) {
      const entity = createPiece({ entities: [] }, choice);
      expect(entity.mechanism?.type).toBe('security-camera');
    }
    // The style swaps in the inspector (« Apparence »): the three heads are one family.
    for (const model of ['security-camera', 'ball-camera', 'ptz-dome'] as const) {
      const { family, others } = appearanceChoices(model, 'security-camera');
      expect([...family, ...others]).toEqual(expect.arrayContaining(['security-camera', 'ball-camera', 'ptz-dome']));
    }
  });

  it('le dôme ne bascule pas et n’a pas de bras mural ; la boule, si', async () => {
    const { cameraHeadPitches, cameraWallArm } = await import('../src/content/camera-aim');
    expect([cameraHeadPitches('ptz-dome'), cameraWallArm('ptz-dome')]).toEqual([false, false]);
    expect([cameraHeadPitches('ball-camera'), cameraWallArm('ball-camera')]).toEqual([true, true]);
    expect([cameraHeadPitches('security-camera'), cameraWallArm(undefined)]).toEqual([true, true]);
  });

  it('montre les trois styles dans l’accueil de Complexe', async () => {
    const { complexeValidesRoom } = await import('./fixtures/maps/complexe-valides');
    const cameras = complexeValidesRoom().entities.filter(entity => entity.mechanism?.type === 'security-camera');
    expect(cameras.map(entity => entity.model).sort()).toEqual(['ball-camera', 'ptz-dome', 'security-camera']);
  });
});

describe('modèles des styles de caméra (CAMERAS-2)', () => {
  it('restent dans leur boîte de référence (pack de kit)', async () => {
    const { buildKitAsset } = await import('../src/rendering/kit/build');
    const { kitAssets } = await import('../src/content/kit-catalog');
    const { loadKitAssets } = await import('../src/rendering/kit/decor-lots');
    await loadKitAssets(['ball-camera', 'ptz-dome']);
    for (const asset of ['ball-camera', 'ptz-dome'] as const) {
      const size = kitAssets[asset].size as [number, number, number];
      const raw = buildKitAsset(asset, { size, color: '#e8eef0' }, true);
      expect(raw.body.positions.length).toBeGreaterThan(108);
      for (const mesher of [raw.body, raw.light]) mesher.positions.forEach((value, i) => {
        expect(Math.abs(value)).toBeLessThanOrEqual(size[i % 3]! / 2 + 1e-6);
      });
    }
  });
});
