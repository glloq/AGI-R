// Cadrage d'une session de terminal (docs/47 § 5) : l'écran entier dans la partie libre de
// l'image, jamais caché par le robot ; de l'épaule, le robot est dans l'image.
import { describe, expect, it } from 'vitest';
import { screenFace, screenSamples } from '../src/content/terminal-screen';
import { aimAtScreen, frameTerminal, freeExtent, type TerminalShotInput } from '../src/runtime/terminal-framing';

const console0 = { position: [-1.6, 0.25, -2.7] as [number, number, number], size: [0.5, 0.5, 0.32] as [number, number, number], mechanism: { type: 'ai-console' } } as Parameters<typeof screenFace>[0];
const screen = screenFace(console0);
// The robot where the approach puts it: 0.55 m in front of the console, facing it.
const robot = { position: [-1.6, 0, -2.7 + 0.16 + 0.55] as [number, number, number], heading: 0 };
const base: TerminalShotInput = { screen, box: { position: console0.position, size: console0.size }, robot, kind: 'shoulder', fov: 55, aspect: 1280 / 686, text: 0.6, layout: 'side' };

function seenInside(input: TerminalShotInput) {
  const shot = frameTerminal(input);
  const extent = freeExtent(input.fov, input.aspect, input.text, input.layout);
  const eye = shot.position;
  const forward = (() => { const v = [screen.center[0] - eye[0], screen.center[1] - eye[1], screen.center[2] - eye[2]]; const l = Math.hypot(...v); return v.map(x => x / l); })();
  const right = (() => { const v = [-forward[2]!, 0, forward[0]!]; const l = Math.hypot(...v); return v.map(x => x / l); })();
  const up = [right[1]! * forward[2]! - right[2]! * forward[1]!, right[2]! * forward[0]! - right[0]! * forward[2]!, right[0]! * forward[1]! - right[1]! * forward[0]!];
  return { shot, inside: screenSamples(screen).every(point => {
    const v = [point[0] - eye[0], point[1] - eye[1], point[2] - eye[2]];
    const z = v.reduce((sum, x, k) => sum + x * forward[k]!, 0);
    const x = v.reduce((sum, a, k) => sum + a * right[k]!, 0) / z;
    const y = v.reduce((sum, a, k) => sum + a * up[k]!, 0) / z;
    return z > 0 && Math.abs(x) <= extent.x && Math.abs(y) <= extent.y;
  }) };
}

describe('terminal : géométrie de l’écran', () => {
  it('console AGI-R : écran au centre du cadre, tourné vers +Z ; un quart de tour le tourne', () => {
    expect(screen.normal).toEqual([0, 0, 1]);
    expect(screen.center[1]).toBeCloseTo(0.275, 3);
    expect(screen.width).toBeCloseTo(0.27, 3);
    const turned = screenFace({ ...console0, yaw: 1 });
    expect(turned.normal[0]).toBeCloseTo(1, 6);
    expect(turned.normal[2]).toBeCloseTo(0, 6);
    expect(turned.right[2]).toBeCloseTo(-1, 6);
  });

  it('terminal incliné : l’écran regarde vers le haut et vers l’avant', () => {
    const face = screenFace({ position: [0, 0.19, 0], size: [0.4, 0.38, 0.22], mechanism: { type: 'terminal' } } as Parameters<typeof screenFace>[0]);
    expect(face.normal[1]).toBeGreaterThan(0.2);
    expect(face.normal[2]).toBeGreaterThan(0.9);
  });
});

describe('terminal : cadrage de la session', () => {
  it('de l’épaule : écran entier dans la partie libre, robot visible, pas devant l’écran', () => {
    const { shot, inside } = seenInside(base);
    expect(inside).toBe(true);
    expect(shot.robotVisible).toBe(true);
    expect(shot.fill).toBeGreaterThan(0.3);
    // The camera stands behind the robot (farther from the screen) and above its head.
    expect(shot.position[2]).toBeGreaterThan(robot.position[2]);
    expect(shot.position[1]).toBeGreaterThan(0.5);
  });

  it('face à l’écran : plus grand, caméra entre le robot et l’écran', () => {
    const { shot, inside } = seenInside({ ...base, kind: 'screen' });
    expect(inside).toBe(true);
    expect(shot.fill).toBeGreaterThan(0.6);
    expect(shot.position[2]).toBeLessThan(robot.position[2] - 0.15);
    expect(shot.fill).toBeGreaterThan(frameTerminal(base).fill);
  });

  it('écran étroit (texte en bas) et salle qui bloque : l’écran reste entier', () => {
    expect(seenInside({ ...base, layout: 'bottom', text: 0.55, aspect: 0.5 }).inside).toBe(true);
    // A wall 1 m in front of the console: candidates farther are refused.
    const free: TerminalShotInput['free'] = (_a, b) => (b[2] > -1.7 ? 0.5 : 1);
    const { shot, inside } = seenInside({ ...base, free });
    expect(inside).toBe(true);
    expect(shot.position[2]).toBeLessThanOrEqual(-1.7);
  });

  it('le point visé par la caméra est hors de la boîte du terminal, sur la même ligne de visée', () => {
    const shot = frameTerminal(base);
    const [x, y, z] = shot.focus;
    const outside = Math.abs(x - console0.position[0]) > 0.25 || Math.abs(y - 0.25) > 0.25 || Math.abs(z - console0.position[2]) > 0.16;
    expect(outside).toBe(true);
    const d = shot.distance;
    const camera = [x + Math.sin(shot.yaw) * Math.cos(shot.pitch) * d, y + Math.sin(shot.pitch) * d, z + Math.cos(shot.yaw) * Math.cos(shot.pitch) * d];
    camera.forEach((value, k) => expect(value).toBeCloseTo(shot.position[k]!, 6));
  });

  it('le robot lève ou baisse la tête vers l’écran, dans les limites du cou', () => {
    const [yaw, pitch] = aimAtScreen(screen, robot);
    expect(yaw).toBeCloseTo(0, 3);
    expect(pitch).toBeLessThan(0);
    const [sideYaw] = aimAtScreen(screen, { ...robot, position: [-1.0, 0, -2.0] });
    expect(sideYaw).toBeGreaterThan(0.3);
  });
});
