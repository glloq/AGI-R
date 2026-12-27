/** FINITION-7 (docs/190): names without ids, actions of R-01 one after the other, words for the numbers. */
import { expect, test } from 'vitest';
import { nodeTitle } from '../src/apps/terminal-editor/dialogue-shapes';
import { actionSeconds, onlyStarter, timeAfter } from '../src/content/animation/robot-after';
import { doorRooms } from '../src/content/floor-plan';
import { paramChoices } from '../src/content/forms';
import { numberedName } from '../src/content/numbered-name';
import { floorPlanSchema } from '../src/content/room';
import { primitives } from '../src/geometry/primitives';

test('une chose du plan a un nom et un numéro, jamais son identifiant', () => {
  expect(numberedName('Ascenseur', 'ascenseur-1')).toBe('Ascenseur 1');
  expect(numberedName('Passe-câble', 'cable-12')).toBe('Passe-câble 12');
  expect(numberedName('Tuyau', 'sud-1')).toBe('Tuyau sud-1');
  expect(numberedName('Câble', 'cable-arrivee')).toBe('Câble cable-arrivee');
});

test('deux portes entre les mêmes pièces : la seconde a son rang', () => {
  const paint = { material: 'plaster' as const };
  const look = { floor: paint, walls: paint, ceiling: paint };
  const plan = floorPlanSchema.parse({ version: 1, height: 2.6, rooms: [
    { id: 'o', label: 'Ouest', x: -4, z: 0, width: 4, depth: 6, ...look }, { id: 'e', label: 'Est', x: 0, z: 0, width: 4, depth: 6, ...look },
  ], doors: [
    { id: 'porte-1', x: 0, z: 1.5, kind: 'door', width: 1, height: 2 }, { id: 'porte-2', x: 0, z: 4.5, kind: 'door', width: 1, height: 2 },
  ] });
  expect(plan.doors.map(door => doorRooms(plan, door))).toEqual(['Ouest / Est', 'Ouest / Est (2)']);
});

test('une action de R-01 ajoutée au même instant va après les autres, sans en remplacer une', () => {
  const track = { id: 'robot', type: 'robot' as const, enabled: true, actions: [
    { t: 1, do: 'jump' as const, power: 0 }, { t: 2, do: 'gesture' as const, gesture: 'salut' }, { t: 6, do: 'grip' as const },
  ] };
  const gestures = [{ id: 'salut', label: 'Salut', keys: [{ t: 0 }, { t: 1.5 }] }] as never;
  expect(timeAfter(track, 0.5, gestures)).toBe(0.5);
  expect(timeAfter(track, 1, gestures)).toBe(3.5);
  expect(timeAfter(track, 6, gestures)).toBe(6.5);
  expect(onlyStarter(track)).toBe(false);
  expect(onlyStarter({ ...track, actions: [{ t: 0, do: 'react', mood: 'yes' }] })).toBe(true);
  expect(actionSeconds({ t: 0, do: 'carried', heading: 180, seconds: 2, ease: 'linear', about: [0, 0], centre: false })).toBe(2);
});

test('la bande d’un nœud de ZIA ne répète pas son identifiant', () => {
  expect(nodeTitle('end', 'fin')).toBe('Fin');
  expect(nodeTitle('phone', 'message-2')).toBe('Téléphone 2');
  expect(nodeTitle('phone', 'accueil')).toBe('Téléphone · accueil');
});

test('la plateforme de Meshs se règle par des mots', () => {
  const words = primitives.platform.params.flatMap(param => paramChoices(param) ?? []);
  expect(words.map(item => item.label)).toEqual(['Forme', 'Style', 'Bords', 'Support', 'Couleur', 'Taille']);
});
