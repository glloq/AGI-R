import { SphericalHarmonics3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { STANDARD_LIGHTING } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { fillDirections, fillHarmonics } from '../src/rendering/fill-light';

const white = { intensity: 1, color: '#ffffff', azimuth: 0, elevation: 35 };
const irradiance = (sh: SphericalHarmonics3, normal: Vector3) => sh.getIrradianceAt(normal.clone().normalize(), new Vector3()).x;

describe('lumière d’ambiance à trois soleils', () => {
  it('place trois soleils à 120° les uns des autres, à la même hauteur', () => {
    const [a, b, c] = fillDirections({ azimuth: 30, elevation: 35 });
    for (const direction of [a!, b!, c!]) {
      expect(direction.length()).toBeCloseTo(1, 6);
      expect(direction.y).toBeCloseTo(Math.sin(35 * Math.PI / 180), 6);
    }
    const flat = (v: Vector3) => new Vector3(v.x, 0, v.z).normalize();
    expect(flat(a!).angleTo(flat(b!)) * 180 / Math.PI).toBeCloseTo(120, 4);
    expect(flat(b!).angleTo(flat(c!)) * 180 / Math.PI).toBeCloseTo(120, 4);
    // Same convention as the key light (view.ts): azimuth 0 comes from +z.
    expect(fillDirections({ azimuth: 0, elevation: 0 })[0]!.z).toBeCloseTo(1, 6);
  });

  it('éclaire chaque face selon son orientation, sans face noire ni dominante', () => {
    const sh = fillHarmonics(white);
    const up = irradiance(sh, new Vector3(0, 1, 0));
    // Three suns at 35°: the top receives about 3·sin 35° ≈ 1.72.
    expect(up).toBeGreaterThan(1.5);
    expect(up).toBeLessThan(1.95);
    // Every wall, whatever its orientation, gets light (no black side).
    for (let angle = 0; angle < 360; angle += 15) {
      const radians = angle * Math.PI / 180;
      const side = irradiance(sh, new Vector3(Math.sin(radians), 0, Math.cos(radians)));
      expect(side, `mur à ${angle}°`).toBeGreaterThan(0.5);
      expect(side).toBeLessThan(up);
    }
    // Underneath stays dimmest, never negative.
    const down = irradiance(sh, new Vector3(0, -1, 0));
    expect(down).toBeGreaterThanOrEqual(-0.05);
    expect(down).toBeLessThan(0.3);
  });

  it('suit l’intensité et la couleur, et rien quand l’intensité est nulle', () => {
    const half = fillHarmonics({ ...white, intensity: 0.5 });
    expect(irradiance(half, new Vector3(0, 1, 0))).toBeCloseTo(irradiance(fillHarmonics(white), new Vector3(0, 1, 0)) / 2, 6);
    const red = fillHarmonics({ ...white, color: '#ff0000' }).getIrradianceAt(new Vector3(0, 1, 0), new Vector3());
    expect(red.x).toBeGreaterThan(1);
    expect(red.y).toBeCloseTo(0, 6);
    expect(fillHarmonics({ ...white, intensity: 0 }).coefficients.every(c => c.length() === 0)).toBe(true);
  });

  it('porte la lumière d’une salle qui n’en dit rien ; facultative dans une lumière décrite', () => {
    const shell = createClosedRoom('fill', 'Fill', { width: 4, depth: 4, height: 3 });
    // No lighting block: the standard light, without a sun, the three suns on (ADR 0137).
    expect(roomSchema.parse(shell).lighting).toEqual(STANDARD_LIGHTING);
    expect(STANDARD_LIGHTING.sun).toBe(false);
    expect(STANDARD_LIGHTING.fill.intensity).toBeGreaterThan(STANDARD_LIGHTING.ambient);
    // A room that describes its light has what it wrote: no sun unless asked, no fill suns either.
    expect(roomSchema.parse({ ...shell, lighting: { ambient: 0.3 } }).lighting).toEqual({ ambient: 0.3, ambientColor: '#e8f8ff', sun: false });
    const room = roomSchema.parse({ ...shell, lighting: { fill: {} } });
    expect(room.lighting?.fill).toEqual({ intensity: 0.25, color: '#dfe8ff', azimuth: 0, elevation: 35 });
    expect(() => roomSchema.parse({ ...shell, lighting: { fill: { intensity: 5 } } })).toThrow();
    expect(() => roomSchema.parse({ ...shell, lighting: { fill: { elevation: 90 } } })).toThrow();
  });
});

describe('rayons des soleils (calque Lumières du Studio)', () => {
  it('trace le soleil à ombre et les trois soleils d’ambiance, depuis le milieu de la salle', async () => {
    const { sunLines } = await import('../src/rendering/debug-layers');
    const shell = createClosedRoom('fill', 'Fill', { width: 4, depth: 4, height: 3 });
    // One segment = 6 numbers.
    expect(sunLines(roomSchema.parse({ ...shell, lighting: { sun: true } })).length).toBe(6);
    expect(sunLines(roomSchema.parse({ ...shell, lighting: { sun: false } })).length).toBe(0);
    const both = sunLines(roomSchema.parse({ ...shell, lighting: { sun: true, fill: {} } }));
    expect(both.length).toBe(24);
    // Each fill ray rises away from the room's centre (its light comes from above).
    for (let i = 6; i < 24; i += 6) expect(both[i + 4]!).toBeGreaterThan(both[i + 1]!);
  });
});

describe('styles et modèles de salle', () => {
  it('un style règle les soleils d’ambiance, qui portent sa lumière ; les modèles fermés prennent la lumière standard', async () => {
    const { applyRoomStyle, roomStyles } = await import('../src/content/room-styles');
    const { buildTemplate } = await import('../src/content/room-templates');
    const shell = createClosedRoom('fill', 'Fill', { width: 4, depth: 4, height: 3 });
    const room = roomSchema.parse({ ...shell, lighting: { fill: { intensity: 0.4 } } });
    expect(applyRoomStyle(room, 'night-watch').lighting).toEqual(roomSchema.parse({ ...shell, lighting: roomStyles['night-watch'].lighting }).lighting);
    // No style keeps a shadow-casting sun: the option is the author's (ADR 0137).
    for (const style of Object.values(roomStyles)) expect(style.lighting).toMatchObject({ sun: false, fill: { azimuth: 15 } });
    expect(buildTemplate('office', { width: 4, depth: 4, height: 3 }).lighting).toEqual(STANDARD_LIGHTING);
    expect(buildTemplate('optics-lab', { width: 4, depth: 4, height: 3 }).lighting).toMatchObject({ ambient: 0.5, sun: false });
  });
});
