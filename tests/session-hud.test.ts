import { expect, it } from 'vitest';
import { metricsLine, projectionAngle, statusLine } from '../src/apps/session-hud';
import { heightsRoom } from '../src/content/heights-room';
import { World } from '../src/runtime/world';

const base = { firstPerson: false, captureFailed: false, photos: 0, projecting: false, projectionThrow: 1.5, gripNotice: '' };

it('la ligne d’état annonce l’action de E, puis la vue du robot et la photo', () => {
  const world = new World(heightsRoom());
  world.player.splice(0, 3, -5.4, 1.2, -1.1);
  expect(statusLine(world, base)).toBe('E · Interrupteur de la mezzanine');
  expect(statusLine(world, { ...base, firstPerson: true })).toBe('Vue du robot · E · Photographier le cadre');
  expect(statusLine(world, { ...base, firstPerson: true, photos: 1 })).toContain('P · Projeter');
  expect(statusLine(world, { ...base, firstPerson: true, photos: 1, captureFailed: true })).toContain('Capture indisponible');
  expect(statusLine(world, { ...base, projecting: true })).toContain(`angle ${projectionAngle(1.5)}°`);
});

it('angle de projection et compteur de mesures', () => {
  expect(projectionAngle(1.5)).toBe(37);
  expect(metricsLine({ fps: 19.96, calls: 42, software: true }, false)).toBe('20.0 FPS · 42 appels · rendu logiciel');
  expect(metricsLine({ fps: 19.96, calls: 42, software: false }, true)).toBe('0 FPS · 42 appels · au repos');
  expect(metricsLine({ calls: 3 }, false)).toBe('… FPS · 3 appels');
});
