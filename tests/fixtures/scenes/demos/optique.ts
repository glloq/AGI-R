import { PLAN_PRESETS } from '../../../../src/content/floor-plan-presets';
import { floorPlanSchema, type Entity, type FloorPlan, type Room } from '../../../../src/content/room';
import { board, content, cue, demoRoom, say, turnOn } from '../../../../src/content/demos/demo-kit';

/** Code shared by the plate to photograph and the photo reader (compared as codes, never pixels). */
export const OPTIQUE_PHOTO = 'plaque-labo';

/**
 * Plan of « Laboratoire »: the Lab's preset of the same name (airlock, laboratory, technical
 * room). The technical room opens on a signal (the beam detector); a door on the laboratory's
 * south wall leads nowhere (« condamnée »).
 */
export function optiquePlan(): FloorPlan {
  const preset = PLAN_PRESETS.find(item => item.id === 'lab')!.make();
  return floorPlanSchema.parse({
    ...preset,
    ambience: { level: 0.8, shadows: true },
    doors: [
      ...preset.doors.map(door => door.id === 'porte-technique' ? { ...door, auto: false } : door),
      { id: 'porte-serre', x: 1, z: 3.5, kind: 'door' },
    ],
  });
}

/**
 * Demo 3 · « Laboratoire » (ADR 0080): light and pictures. A crank turns a mirror: one step sends
 * the beam of the laser onto the detector, and a reaction opens the technical room. The cyan plate
 * of the laboratory is photographed (E in the robot's view), then projected (P) onto the reader of
 * the technical room: the exit unlocks. Covers beam, mirror and crank, detector, photo clue,
 * projector and photo reader, shadows of the generated lights.
 */
export function optiqueRoom(): Room {
  return demoRoom(optiquePlan(), 'demo-optique', 'Démo 3 · Laboratoire', {
    spawn: [-1.8, 0, 1.6],
    settings: {
      capabilities: { lamp: 'start', camera: 'start', projector: 'start', zoom: 'start', jump: 'off' },
      loading: { title: 'Démo 3 · Laboratoire', mode: 'mix', transmissions: [{ id: 'optique-1', text: 'Banc optique en veille : faisceau de test actif.' }] },
    },
    entities: room => {
      const { entities, add, put } = content(room);
      add(board('panneau-labo', 'Laboratoire', [
        '[E] devant la manivelle : un cran tourne le miroir.',
        '[A] vue du robot, puis [E] : photographier.',
        '[P] projeter la dernière photo.',
      ], [-2.895, 1.3, -1.6], '+x', 1.9));
      // Beam bench (as the showcase station): laser → mirror on a crank → detector.
      put('projector', 'laser', 'Émetteur laser', [-1, 0], { model: 'laser-emitter', position: [-1, 0.5, 0], size: [0.1, 0.13, 0.15], mechanism: { type: 'projector', radians: 0, range: 5, controlled: false } });
      put('crank', 'manivelle', 'Manivelle du miroir', [-1, -0.3], { size: [0.375, 0.08, 0.09], mechanism: { type: 'crank', axis: 'z', stops: 16 } });
      // 45° per crank step (a sixteenth of a turn, doubled by the mirror's mount).
      put('mirror', 'miroir', 'Miroir orientable', [-1, -1.5], { position: [-1, 0.5, -1.5], size: [0.7, 0.7, 0.06], mechanism: { type: 'mirror', axis: 'y', positions: { start: 0, step: 45 } } });
      put('receiver', 'detecteur', 'Détecteur', [0.25, -1.5], { position: [0.25, 0.5, -1.5] });
      put('kit:optical-table', 'table-optique', 'Table optique', [2.6, -2.7]);
      put('kit:lab-bench', 'paillasse', 'Paillasse', [2.4, 2.9]);
      put('kit:fume-hood', 'hotte', 'Hotte', [-2.3, 3], {}, 2);
      put('kit:periodic-table', 'tableau-periodique', 'Tableau périodique', [-1, -3.39], { position: [-1, 1.5, -3.395] });
      // The plate to photograph, on the north wall of the laboratory.
      add({ id: 'plaque', label: 'Plaque cyan à photographier', position: [3.6, 0.43, -3.36], size: [0.45, 0.54, 0.08], color: '#49ceca', solid: true,
        mechanism: { type: 'photo-clue', code: OPTIQUE_PHOTO } } as Entity);
      // Technical room: the reader and the exit.
      add({ id: 'lecteur', label: 'Lecteur photo', position: [7.84, 0.46, -2], size: [0.11, 0.78, 0.68], color: '#e7a25d', solid: true,
        mechanism: { type: 'photo-reader', code: OPTIQUE_PHOTO } } as Entity);
      put('kit:server-rack', 'baie', 'Baie serveur', [6, -3], {}, 0);
      put('exit', 'sortie', 'Trappe de sortie', [7.3, 0], { model: 'exit-hatch', mechanism: { type: 'exit', locked: true } });
      return entities;
    },
    links: [{ from: 'manivelle', to: 'miroir' }, { from: 'lecteur', to: 'sortie' }],
    reactions: [
      { id: 'intro', label: 'Accueil', when: [{ on: 'level-starts' }], do: [say('Laboratoire. Le faisceau du banc optique ouvre le local technique.', 5)] },
      { id: 'faisceau', label: 'Faisceau reçu', once: true, when: [{ on: 'turns-on', entity: 'detecteur' }],
        do: [turnOn('plan-door-porte-technique'), cue('success'), say('Faisceau reçu : le local technique s’ouvre.')] },
      { id: 'photo-lue', label: 'Photo reconnue', once: true, when: [{ on: 'turns-on', entity: 'lecteur' }],
        do: [say('Photo reconnue : la trappe de sortie est déverrouillée.')] },
    ],
    objectives: {
      order: 'sequence',
      steps: [
        { id: 'faisceau', label: 'Dévier le faisceau sur le détecteur', signal: 'detecteur', expected: true },
        { id: 'photo', label: 'Projeter la photo de la plaque sur le lecteur', signal: 'lecteur', expected: true },
      ],
    },
  });
}
