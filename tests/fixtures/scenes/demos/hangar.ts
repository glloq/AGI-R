import { PLAN_PRESETS } from '../../../../src/content/floor-plan-presets';
import { floorPlanSchema, type Entity, type FloorPlan, type Room } from '../../../../src/content/room';
import { board, content, cue, demoRoom, say, turnOn } from '../../../../src/content/demos/demo-kit';

/** Height of the mezzanine deck (m): the stairs climb it, the lift serves it. */
export const MEZZANINE = 0.6;

/**
 * Plan of « Hangar »: the Lab's « Hall à piliers » preset. The storeroom is reached through a
 * crawl passage (R-01 only), the office through a passage whose threshold is too high to drive
 * over; a door in the hall's west wall leads nowhere (« condamnée »).
 */
export function hangarPlan(): FloorPlan {
  const preset = PLAN_PRESETS.find(item => item.id === 'hall')!.make();
  return floorPlanSchema.parse({
    ...preset,
    ambience: { level: 0.7, shadows: false },
    rooms: preset.rooms.map(room => room.id === 'reserve' ? { ...room, lights: false } : room),
    doors: [
      ...preset.doors.map(door => door.id === 'porte-reserve' ? { id: door.id, x: door.x, z: door.z, kind: 'crawl' } : door),
      { id: 'porte-quai', x: -6, z: 0, kind: 'door', width: 1.2 },
    ],
  });
}

/** A box given by its corners. */
const box = (id: string, label: string, x: [number, number], y: [number, number], z: [number, number], color: string, extra: Partial<Entity> = {}): Entity => ({
  id, label, position: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]], color, solid: true, ...extra,
} as Entity);

/**
 * Demo 4 · « Hangar » (ADR 0080): heights and modules. The lamp and the jump wait for their
 * floppy, the camera is forbidden. « Module lampe » lies on the hall floor, « Module saut » on the
 * mezzanine (stairs, or the lift); each one, inserted in the AGI-R console, installs its module
 * for good. The exit of the office is locked: the light sensor of the dark storeroom, reached
 * through a crawl passage, unlocks it once the robot's lamp shines on it; the office threshold is
 * too high to drive over, a hop gets onto it. Battens and a camber on the way: each track follows
 * its ground. Covers stairs, mezzanine, lift, crawl passage, rough ground, AGI-R console and
 * capability floppies, lamp and jump by floppy, a forbidden capability, light sensor.
 */
export function hangarRoom(): Room {
  return demoRoom(hangarPlan(), 'demo-hangar', 'Démo 4 · Hangar', {
    spawn: [-2, 0, 2.8],
    settings: {
      capabilities: { lamp: 'disk', jump: 'disk', camera: 'off', projector: 'off' },
      idleReactions: { enabled: true, delay: 30 },
      loading: { title: 'Démo 4 · Hangar', mode: 'mix', transmissions: [{ id: 'hangar-1', text: 'Modules lampe et saut détectés dans le hangar.' }] },
    },
    entities: room => {
      const { entities, add, put } = content(room);
      add(board('panneau-hangar', 'Hangar', [
        'Modules : lampe au sol, saut sur la mezzanine.',
        '[E] devant la console : l’allumer, puis y insérer',
        'une disquette. [F] lampe · [Espace] sauter.',
        'Le passage bas mène à la réserve sombre.',
      ], [0, 1.4, 3.895], '-z', 2));
      // Mezzanine (north-west): a deck reached by the stairs (south) or the lift (east), a rail.
      add(box('mezzanine', 'Mezzanine', [-6, -4], [0, MEZZANINE], [-4, -1.8], '#6f8794', { surface: { material: 'tread-plate', tint: '#8a979e' } }));
      add(box('garde-corps', 'Garde-corps', [-4.06, -4], [MEZZANINE, MEZZANINE + 0.3], [-4, -3.4], '#e2b13c', { castShadow: false }));
      put('stairs', 'escalier', 'Escalier de la mezzanine', [-5, -1.2], { position: [-5, MEZZANINE / 2, -1.2], size: [0.8, MEZZANINE, 1.2], slope: '-z' });
      put('lift', 'ascenseur', 'Ascenseur de la mezzanine', [-3.55, -2.6], { mechanism: { type: 'elevator', mode: 'auto', travel: MEZZANINE - 0.06, speed: 0.4, dwell: 2 } });
      put('floppy', 'disquette-saut', 'Disquette « Module saut »', [-5.4, -3.2], {
        position: [-5.4, MEZZANINE + 0.01, -3.2],
        mechanism: { type: 'item', disk: { kind: 'capability', grants: 'jump', label: 'Module saut', text: 'Saut installé ([Espace]).', face: 'happy' } },
      });
      // Hall floor: the lamp floppy, the console, rough ground, decor.
      put('floppy', 'disquette-lampe', 'Disquette « Module lampe »', [1.2, -3], {
        color: '#f2c14e',
        mechanism: { type: 'item', disk: { kind: 'capability', grants: 'lamp', label: 'Module lampe', text: 'Lampe frontale installée ([F]).', face: 'happy' } },
      });
      put('ai-console', 'console', 'Console AGI-R', [0, -3.7], { mechanism: { accepts: ['disquette-lampe', 'disquette-saut'], greeting: 'Hangar R-01' } });
      for (const [i, z] of [0.6, 1, 1.4].entries()) put('bump', `latte-${i + 1}`, 'Latte au sol', [1.6, z]);
      put('bank', 'devers', 'Dévers', [-1, 0], {}, 0);
      put('kit:pallet', 'palette', 'Palette', [3.8, -3.2]);
      put('kit:storage-rack', 'rayonnage', 'Rayonnage', [-2, -3.6]);
      put('kit:barrel', 'fut-1', 'Fût', [4.6, 3.3]);
      put('kit:hand-truck', 'diable', 'Diable', [-4.8, 3.2]);
      // The office threshold: 12 cm, a hop gets onto it.
      put('jump-step', 'seuil', 'Seuil haut (sauter)', [5.6, 2], {}, 1);
      // Storeroom (dark, through the crawl passage): the sensor that unlocks the exit.
      put('light-sensor', 'capteur', 'Capteur de lumière de la sortie', [9, -3.4]);
      put('kit:cardboard-box', 'cartons', 'Cartons', [7, -3.5]);
      // Office: the exit.
      put('exit', 'sortie', 'Trappe de sortie', [9, 3], { model: 'exit-hatch', mechanism: { type: 'exit', locked: true } });
      return entities;
    },
    memories: [{ id: 'sortie-ouverte', label: 'Sortie déverrouillée', kind: 'flag' }],
    reactions: [
      { id: 'intro', label: 'Accueil', when: [{ on: 'level-starts' }], do: [say('Hangar. Il manque à R-01 sa lampe et son saut : deux disquettes à trouver.', 4)] },
      { id: 'module', label: 'Module installé', when: [{ on: 'turns-on', entity: 'console' }], do: [cue('success')] },
      // The sensor sees the lamp only while it shines on it: the reaction keeps the exit unlocked.
      { id: 'sortie', label: 'Sortie déverrouillée', once: true, when: [{ on: 'turns-on', entity: 'capteur' }],
        do: [turnOn('sortie'), { do: 'set-memory', memory: 'sortie-ouverte', value: true }, say('Trappe de sortie déverrouillée, dans le bureau.')] },
    ],
    objectives: {
      order: 'any',
      steps: [
        { id: 'module', label: 'Installer un module', signal: 'console', expected: true },
        { id: 'capteur', label: 'Éclairer le capteur de la réserve', signal: 'capteur', expected: true },
        { id: 'sortie', label: 'Déverrouiller la sortie', signal: 'sortie-ouverte', expected: true },
      ],
      note: 'Sauter sur le seuil du bureau se vérifie en jouant.',
    },
  });
}
