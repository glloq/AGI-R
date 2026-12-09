import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * Ghost Protocol (docs/31-ghost-protocol.md): the relay terminal knows the real code (found in
 * this room: the colour of the lamp on the north wall) and, the level enabling it, the codes of a
 * former installation. Such a code gets a dry answer from the terminal and lights nothing. The
 * fictional maintenance sheet published beside the game (docs/31 § 4) is never loaded by it.
 */
export function archivesRoom(): Room {
  const shell = createClosedRoom('archives-lab', 'Archives fictives : anciens codes', { width: 5, depth: 5, height: 2.5 });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.45],
    lighting: { ambient: 1.1, sun: false },
    settings: { ghostProtocol: { enabled: true, message: 'Code d’une ancienne installation : ce relais a été remplacé depuis. Le bon code est dans cette salle.' } },
    entities: [
      ...shell.entities,
      { id: 'indicator', label: 'Voyant vert', position: [0, 1.4, -2.42], size: [0.3, 0.18, 0.14], color: '#56d9ac', solid: false, mechanism: { type: 'lamp' } },
      { id: 'terminal', label: 'Terminal du relais', position: [0, 0.32, 0.9], size: [0.4, 0.38, 0.22], color: '#eeae61', solid: false,
        mechanism: {
          type: 'terminal', prompt: 'Code d’accès du relais ?', answers: ['vert'],
          hint: 'La couleur du voyant du mur nord.',
          ghost: { answers: ['R01-B2-ALPHA', 'RELAIS-7741'] },
        } },
    ],
    links: [{ from: 'terminal', to: 'indicator', input: 'in' }],
  });
}

/**
 * Level settings of docs/33 on the same relay: the level's own loading screen (shown from its
 * first load), and the Browser Protocol writing fictional logs to the console (F12) and a game
 * cookie holding a former code. Nothing is required to solve the room: the real code stays the
 * colour of the lamp.
 */
export function browserLogsRoom(): Room {
  const room = archivesRoom();
  return roomSchema.parse({
    ...room,
    id: 'browser-lab',
    title: 'Archives fictives : journaux du navigateur',
    settings: {
      ...room.settings,
      loading: {
        title: 'ARCHIVES R-01 · SECTEUR B2',
        mode: 'mix',
        transmissions: [
          { id: 'b2-index', text: 'Indexation des anciennes fiches de maintenance du relais B2…' },
          { id: 'b2-replaced', text: 'Le relais B2 a été remplacé. Personne n’a prévenu les archives.' },
        ],
      },
      browserProtocol: {
        console: [
          { id: 'legacy-boot', on: { type: 'enter' }, style: 'terminal', text: '[R-01/legacy] Relais B2 : code de maintenance migré vers R01-B2-ALPHA.' },
          { id: 'legacy-open', on: { type: 'signal', entity: 'terminal' }, level: 'warn', style: 'glitch', text: '[R-01/legacy] Relais B2 ouvert sans l’ancien superviseur. Anomalie consignée.' },
        ],
        cookies: [{ id: 'legacy-code', on: { type: 'enter' }, name: 'agi-r-maintenance', value: 'R01-B2-ALPHA' }],
      },
    },
  });
}
