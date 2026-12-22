import { expect, it } from 'vitest';
import { metricsLine, projectionAngle, statusLine, statusParts } from '../src/apps/session-hud';
import { heightsRoom } from './fixtures/scenes/heights-room';
import { World } from '../src/runtime/world';

const base = { firstPerson: false, captureFailed: false, photos: 0, projecting: false, projectionThrow: 1.5, gripNotice: '' };

it('la ligne d’état annonce l’action de E, puis la vue du robot et la photo', () => {
  const world = new World(heightsRoom());
  world.player.splice(0, 3, -5.4, 1.2, -1.1);
  expect(statusLine(world, base)).toBe('E · Interrupteur de la mezzanine');
  expect(statusLine(world, { ...base, firstPerson: true })).toBe('Vue du robot · E · Photographier le cadre');
  expect(statusLine(world, { ...base, firstPerson: true, photos: 1 })).toContain('P · Projeter');
  expect(statusLine(world, { ...base, firstPerson: true, photos: 1, captureFailed: true })).toContain('Capture indisponible');
  // What E does is on the thing itself: only what nothing else says is shown (greg, 2026-12-22).
  expect(statusParts(world, base)).toEqual({ act: 'E · Interrupteur de la mezzanine', note: '' });
  expect(statusParts(world, { ...base, gripNotice: ' · Trop lourd' }).note).toBe('Trop lourd');
  // A phone: no key is named, the acts are on the things (TACTILE-2).
  expect(statusLine(world, { ...base, touch: true })).toBe('');
  expect(statusLine(world, { ...base, touch: true, gripNotice: ' · Bras : posez d’abord l’objet (G)' })).toBe('Bras : posez d’abord l’objet');
  expect(statusLine(world, { ...base, projecting: true })).toContain(`angle ${projectionAngle(1.5)}°`);
});

it('vue du robot sans appareil photo : la ligne d’état ne propose pas de photo', () => {
  const room = heightsRoom();
  const world = new World({ ...room, settings: { ...room.settings, capabilities: { ...room.settings?.capabilities, camera: 'off' } } });
  expect(statusLine(world, { ...base, firstPerson: true })).toBe('Vue du robot · A · Vue extérieure');
});

it('angle de projection et compteur de mesures', () => {
  expect(projectionAngle(1.5)).toBe(37);
  expect(metricsLine({ fps: 19.96, calls: 42, software: true }, false)).toBe('20.0 FPS · 42 appels · rendu logiciel');
  expect(metricsLine({ fps: 19.96, calls: 42, software: false }, true)).toBe('0 FPS · 42 appels · au repos');
  expect(metricsLine({ calls: 3 }, false)).toBe('… FPS · 3 appels');
});

it('annonce la cible choisie parmi plusieurs et les choses seulement lues', async () => {
  const { focusRoom } = await import('./fixtures/scenes/focus-lab');
  const world = new World(focusRoom());
  const targets = world.interactables();
  expect(statusLine(world, base)).toBe(`Cible 1/${targets.length} (Tab) · E · Manivelle à huit crans`);
  expect(statusLine(world, { ...base, targets, target: targets[1] })).toBe(`Cible 2/${targets.length} (Tab) · E · Levier à trois crans`);
  const plaque = targets.find(entity => entity.id === 'plaque')!;
  expect(statusLine(world, { ...base, targets, target: plaque })).toContain('E · Lire · Plaque gravée');
});
