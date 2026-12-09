import { PLAN_PRESETS } from '../../../../src/content/floor-plan-presets';
import { floorPlanSchema, type Entity, type FloorPlan, type Room } from '../../../../src/content/room';
import { board, content, cue, demoRoom, say, turnOn } from '../../../../src/content/demos/demo-kit';

type Collider = NonNullable<Entity['colliders']>[number];

/**
 * Collision of the meeting table at « Mesh précis » as the editor bakes it from the kit mesh
 * (tests/demos.test.ts checks they still match): two pedestals and the top, the ends free below.
 */
export const MEETING_TABLE_PRECISE: Collider[] = [
  { min: [0.125, 0, 0.125], max: [0.375, 0.125, 0.875] }, { min: [0.625, 0, 0.125], max: [0.875, 0.125, 0.875] },
  { min: [0.125, 0.125, 0.25], max: [0.375, 1, 0.75] }, { min: [0.625, 0.125, 0.25], max: [0.875, 1, 0.75] },
  { min: [0.375, 0.5, 0.375], max: [0.625, 0.75, 0.625] }, { min: [0, 0.875, 0], max: [1, 1, 0.25] },
  { min: [0, 0.875, 0.25], max: [0.125, 1, 1] }, { min: [0.375, 0.875, 0.25], max: [0.625, 1, 1] },
  { min: [0.875, 0.875, 0.25], max: [1, 1, 1] }, { min: [0.125, 0.875, 0.75], max: [0.375, 1, 1] },
  { min: [0.625, 0.875, 0.75], max: [0.875, 1, 1] },
];

/** Code of the storeroom terminal, on a sticky note fallen under the meeting table. */
export const BUREAUX_CODE = '582';

/**
 * Plan of « Bureaux »: the Lab's « Étage de bureau » preset as it comes (corridor, four offices,
 * meeting room, break room, storeroom). The storeroom door is opened by a signal (the key in its
 * lock); a door at the west end of the corridor leads nowhere (« condamnée »).
 */
export function bureauxPlan(): FloorPlan {
  const preset = PLAN_PRESETS.find(item => item.id === 'office')!.make();
  return floorPlanSchema.parse({
    ...preset,
    ambience: { level: 0.75, shadows: false },
    doors: [
      ...preset.doors.map(door => door.id === 'porte-reserve' || door.id === 'porte-reunion' ? { ...door, auto: false } : door),
      { id: 'porte-escalier', x: -8, z: 0, kind: 'door' },
    ],
  });
}

/**
 * Demo 2 · « Bureaux » (ADR 0080): an office floor at human scale for a 38 cm robot, on a limited
 * battery. The meeting room opens from a switch at human height in office 1, out of reach from the
 * floor: R-01 climbs a plank onto the desk. The storeroom key lies under a desk of office 2 (R-01
 * drives under it); the code of the storeroom terminal is on a sticky note fallen under the end of
 * the meeting table. Covers the human-scale office, kit furniture with colliders (under tables, on
 * a desk), a plank to climb, self-opening doors, key and lock, terminal, battery.
 */
export function bureauxRoom(): Room {
  return demoRoom(bureauxPlan(), 'demo-bureaux', 'Démo 2 · Bureaux', {
    spawn: [-7, 0, 0],
    battery: { capacity: 160, perMetre: 1, perRadian: 0.2, lampPerSecond: 0.5, perAction: 1 },
    settings: {
      capabilities: { lamp: 'start', jump: 'off', camera: 'off', projector: 'off' },
      loading: { title: 'Démo 2 · Bureaux', mode: 'mix', transmissions: [{ id: 'bureaux-1', text: 'Étage administratif : personne depuis des mois.' }] },
    },
    entities: room => {
      const { entities, add, put } = content(room);
      // Corridor: the boards.
      add(board('panneau-bureaux', 'Bureaux', [
        'La réserve (au fond à droite) est fermée à clé,',
        'la salle de réunion s’ouvre depuis le bureau 1.',
        'Un robot de 38 cm passe sous les bureaux :',
        'regardez là où un humain ne regarde pas.',
        'Batterie limitée : [Recommencer] si elle se vide.',
      ], [-5, 1.3, 0.92], '-z', 2));
      // Offices: desks, chairs, cabinets. The key is under the desk of office 2.
      // A monitor stands on each desk (it moves with it), except in office 1 where R-01 climbs.
      for (const [n, x] of [[1, -6.5], [2, -2], [3, 2], [4, 6]] as const) {
        put('kit:desk', `bureau-${n}-table`, `Bureau ${n} · table`, [x, -4.4]);
        put('kit:office-chair', `bureau-${n}-chaise`, `Bureau ${n} · fauteuil`, [x + 1.1, -3.4]);
        put('kit:filing-cabinet', `bureau-${n}-classeur`, `Bureau ${n} · classeur`, [x - 1.15, -4.6]);
        if (n > 1) put('kit:monitor', `bureau-${n}-ecran`, `Bureau ${n} · écran`, [x, -4.55], { position: [x, 0.75 + 0.2, -4.55], parent: `bureau-${n}-table` });
      }
      // Office 1: the meeting room's switch at human height, reached by a plank onto the desk
      // (0.75 m over 2.5 m, the steepest slope R-01 climbs).
      put('kit:wall-switch', 'interrupteur', 'Interrupteur de la salle de réunion', [-6.5, -4.9075], { position: [-6.5, 1.3, -4.9075] });
      put('ramp', 'planche', 'Planche', [-6.5, -2.8], { size: [0.6, 0.75, 2.5], position: [-6.5, 0.375, -2.8], slope: '-z', surface: { material: 'wood', tint: '#d9b88f', scale: 0.6 } });
      put('kit:plant', 'plante-1', 'Plante', [-4.5, -1.6]);
      put('kit:printer', 'imprimante', 'Imprimante', [5.3, -1.6]);
      put('kit:water-cooler', 'fontaine', 'Fontaine à eau', [0.5, -1.4]);
      put('kit:key', 'cle', 'Clé de la réserve', [-2.2, -4.3], { mechanism: { type: 'item' }, solid: false });
      // Meeting room: the table, its chairs, the sticky note under it.
      put('kit:conference-table', 'table-reunion', 'Table de réunion', [-4, 3.2], { colliders: MEETING_TABLE_PRECISE, mesh: { geometric: true, lod: 'precise', lock: true } });
      for (const [i, x] of [-4.8, -3.2].entries()) {
        put('kit:meeting-chair', `chaise-nord-${i + 1}`, 'Chaise', [x, 2.3]);
        put('kit:meeting-chair', `chaise-sud-${i + 1}`, 'Chaise', [x, 4.2]);
      }
      put('kit:whiteboard', 'tableau-blanc', 'Tableau blanc', [-7.85, 3], {}, 1);
      add({ id: 'post-it', label: 'Post-it tombé sous la table', position: [-5.02, 0.002, 3.2], size: [0.26, 0.01, 0.26], color: '#f2e46b', solid: false,
        mechanism: { type: 'decal', facing: '+y', content: 'text', text: `RÉSERVE\n${BUREAUX_CODE}`, clue: true, reveal: 'always', frame: 'none' } } as Entity);
      // Break room: decor.
      put('kit:vending-machine', 'distributeur', 'Distributeur', [3.4, 4.4]);
      put('kit:kitchen-counter', 'comptoir', 'Comptoir', [1, 4.6]);
      put('kit:canteen-table', 'table-pause', 'Table', [1.8, 2.8]);
      // Storeroom: the lock by its door (corridor side), the terminal, the exit.
      put('kit:keyhole', 'serrure', 'Serrure de la réserve', [7, 0.86], { position: [7, 0.35, 0.86], mechanism: { type: 'socket', item: 'cle' } }, 2);
      put('kit:storage-rack', 'rayonnage', 'Rayonnage', [6, 4.5]);
      put('terminal', 'terminal', 'Terminal de la réserve', [5, 4.4], {
        mechanism: { type: 'terminal', prompt: 'Code de sortie ?', answers: [BUREAUX_CODE], hint: 'Quelqu’un a perdu un post-it pendant une réunion.' },
      });
      put('exit', 'sortie', 'Trappe de sortie', [7.3, 2.2], { model: 'exit-hatch', mechanism: { type: 'exit', locked: true } });
      return entities;
    },
    links: [{ from: 'terminal', to: 'sortie', input: 'in' }],
    reactions: [
      { id: 'intro', label: 'Accueil', when: [{ on: 'level-starts' }], do: [say('Étage de bureaux. La salle de réunion, la réserve, puis la sortie.', 5)] },
      { id: 'ouvrir-reunion', label: 'Ouvrir la salle de réunion', once: true, when: [{ on: 'activated', entity: 'interrupteur' }],
        do: [turnOn('plan-door-porte-reunion'), say('La salle de réunion s’ouvre.')] },
      { id: 'cle-trouvee', label: 'Clé ramassée', once: true, when: [{ on: 'activated', entity: 'cle' }], do: [say('Une clé ! La serrure est à côté de la réserve.')] },
      { id: 'ouvrir-reserve', label: 'Ouvrir la réserve', once: true, when: [{ on: 'turns-on', entity: 'serrure' }],
        do: [turnOn('plan-door-porte-reserve'), cue('success'), say('La réserve s’ouvre.')] },
    ],
    objectives: {
      order: 'any',
      steps: [
        { id: 'serrure', label: 'Ouvrir la réserve avec la clé', signal: 'serrure', expected: true },
        { id: 'reunion', label: 'Ouvrir la salle de réunion depuis le bureau 1', signal: 'interrupteur', expected: true },
        { id: 'code', label: 'Taper le code du post-it', signal: 'terminal', expected: true },
      ],
    },
  });
}
