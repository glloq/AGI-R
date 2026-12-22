import { describe, expect, it } from 'vitest';
import { stickDrive } from '../src/apps/touch-controls';
import { lensFor, PHONE_FRAME_FILL } from '../src/runtime/phone-lens';
import { PHOTO_FRAME, photoFrame } from '../src/runtime/photo-sight';

describe('commandes tactiles (TACTILE-2)', () => {
  it('manche : rien au centre, tout au bord, avant vers le haut, jamais plus de 1', () => {
    expect(stickDrive(0, 0)).toEqual([0, 0]);
    expect(stickDrive(5, -5)).toEqual([0, 0]);
    expect(stickDrive(0, -44)).toEqual([1, 0]);
    expect(stickDrive(200, 0)).toEqual([0, 1]);
    const [throttle, steering] = stickDrive(-20, 20);
    expect(throttle).toBeLessThan(0);
    expect(steering).toBe(throttle);
    expect(throttle).toBeGreaterThan(-1);
  });

  it('cadre photo du téléphone : plus grand, et la même image que sur PC au même zoom', () => {
    // Half-height of the scene the frame holds, one metre away.
    const held = (zoom: number, width: number, height: number, fill: number) =>
      Math.tan(lensFor(zoom, width, height, fill) * Math.PI / 360) * photoFrame(width, height, fill).height / height;
    for (const zoom of [12, 52, 65]) {
      const pc = held(zoom, 1280, 720, PHOTO_FRAME.fill);
      expect(lensFor(zoom, 1280, 720, PHOTO_FRAME.fill)).toBe(zoom);
      expect(held(zoom, 844, 390, PHONE_FRAME_FILL)).toBeCloseTo(pc, 10);
      expect(held(zoom, 390, 608, PHONE_FRAME_FILL)).toBeCloseTo(pc, 10);
    }
    expect(photoFrame(844, 390, PHONE_FRAME_FILL).height).toBeCloseTo(390 * 0.92, 5);
  });
});
