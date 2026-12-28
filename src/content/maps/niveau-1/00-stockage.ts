// Level 1, room 00: the store where R-01 wakes up, folded in its capsule, in the dark (docs/183).
// The player learns to roll, to light the lamp, and to leave by the low opening. ZIA says one thing here, by
// the loudspeaker over that opening, to an R-01 that stays in its capsule (greg, 2026-12-27).
import { CAPSULE_SIZE } from '../../capsule';
import { say } from '../../demos/demo-kit';
import { shelvingBoards } from '../../../geometry/shelving';
import type { Entity } from '../../room';
import { form } from './surfaces';
import { paper, poster, sign, wait, when, zia, zone, type NiveauPart } from './commun';

/** The racks: the adjustable shelving, three shelves of capsules each; the bay R-01 wakes up in keeps its bottom free. */
const RACK = { w: 2.02, h: 2.1, d: 0.62, n: 4, style: 1 } as const, BAY = { ...RACK, n: 3, low: 0.6 } as const;
const SHELVES = shelvingBoards(RACK).slice(0, 3), BAY_SHELVES = shelvingBoards(BAY).slice(0, 2);
const rack = (id: string, label: string, [x, z]: readonly [number, number], params: Record<string, number>, yaw: number, solid = true): Entity =>
  ({ ...form(id, label, 'shelving', params, [x, RACK.h / 2, z], '#3f6ea8', { solid, surface: undefined }), yaw, ...(yaw % 2 ? { size: [RACK.d, RACK.h, RACK.w] } : {}) }) as Entity;
/** The bay R-01 wakes up in: [number, height of its shelf, z]. */
const WEST = [
  ['41', 0, 3.88], ['01', 0, 4.5], ['42', 0, 5.12],
  ...BAY_SHELVES.flatMap((y, row) => [3.88, 4.5, 5.12].map((z, k) => [String(43 + row * 3 + k), y, z] as const)),
] as const;

/** Seconds from the start before ZIA calls an R-01 that has not moved: the boot opens the capsule before the first one, the Lab in the first 1.6. */
export const CALL_AFTER = 4;

export default {
  entities: ({ put, add }) => {
    // R-01's capsule is one place among others: the bottom of a bay, between two of the same.
    put('capsule', 'capsule-depart', 'Capsule R-01', [0.47, 4.5], { mechanism: { type: 'capsule', start: true, opening: 'facade', standUp: false, raiseHead: true } }, 1);
    // Its box would hold R-01 in: the capsules on it stop R-01, not the rack.
    add(rack('rayon-ouest', 'Rayonnage à capsules', [0.4, 4.5], BAY, 1, false));
    WEST.forEach(([number, y, z]) => {
      if (number !== '01' && number !== '47') put('kit:capsule-crate', `capsule-r${number}`, `Capsule R-${number}`, [0.44, z], { position: [0.44, y + 0.24, z] }, 3);
      add(sign(`numero-r${number}`, `R-${number}`, [0.716, y < 0.5 ? 0.575 : y - 0.025, z], 'east', [0.16, 0.045], { background: '#e6dcc0', color: '#1b1f23' }));
    });
    // Two bays of the same capsules on each long wall: the same model, none of them opens.
    let serial = 2;
    for (const [side, z, turns] of [['nord', 2.42, 0], ['sud', 6.58, 2]] as const) {
      for (const [bay, x] of [1.75, 3.85].entries()) {
        const id = `rayon-${side}-${bay + 1}`;
        add(rack(id, 'Rayonnage à capsules', [x, z], RACK, turns));
        for (const y of SHELVES) {
          for (const place of [-0.62, 0, 0.62]) {
            const number = String(serial++).padStart(2, '0');
            // A few places are empty: those candidates have already been « placed ».
            if (['05', '11', '18', '26', '31'].includes(number)) continue;
            put('kit:capsule-crate', `capsule-r${number}`, `Capsule R-${number}`, [x + place, z], { position: [x + place, y + 0.24, z] }, turns);
          }
        }
        add(sign(`${id}-plaque`, `LOT ${side === 'nord' ? 'A' : 'B'}${bay + 1} · CANDIDATS`, [x, 2.1, side === 'nord' ? 2.735 : 6.265], side === 'nord' ? 'south' : 'north', [0.9, 0.14], { background: '#22262a' }));
      }
    }
    // The ones who have left: capsules open and empty, packing nobody folded.
    put('kit:wake-pod', 'capsule-vide-1', 'Capsule R-11, ouverte et vide', [2.35, 3.15], { size: [0.57, 0.72, 0.6], position: [2.35, 0.36, 3.15] });
    put('kit:wake-pod', 'capsule-vide-2', 'Capsule R-26, ouverte et vide', [3.35, 5.85], { size: [0.57, 0.72, 0.6], position: [3.35, 0.36, 5.85] }, 2);
    put('kit:smashed-crate', 'caisse-eventree', 'Caisse de R-18 (forcée de l’intérieur)', [4.4, 3.2], { size: [0.6, 0.42, 0.55], position: [4.4, 0.21, 3.2] }, 1);
    put('kit:robot-crate', 'caisse-expedition', 'Caisse d’expédition, à remplir', [1.55, 5.9], {}, 2);
    put('kit:scattered-papers', 'notices', 'Notices « À déballer avec égards »', [3.5, 3.55], {}, 1);
    // ZIA's only way in: no network here, a loudspeaker over the way out, in sight of the capsule.
    put('speaker', 'voix-stockage', 'Haut-parleur du stockage', [5.88, 4.5], { position: [5.88, 1.15, 4.5], mechanism: { type: 'speaker', message: 'Avancez jusqu’à l’écran, dans la pièce suivante.', tones: '2464', seconds: 5 } }, 3);
    add(zone('zone-capsule', 'Zone · R-01 dans sa capsule', [0.47, 0.3, 4.5], [CAPSULE_SIZE[2], 0.6, CAPSULE_SIZE[0]]));
    // What feeds them: chargers, a cabinet, a panel.
    put('kit:battery-rack', 'chargeur-1', 'Module de charge', [5.55, 2.75], {}, 3);
    put('kit:battery-rack', 'chargeur-2', 'Module de charge', [5.55, 3.55], {}, 3);
    put('kit:breaker-panel', 'tableau-electrique', 'Tableau électrique', [5.87, 3.1], { position: [5.87, 1.3, 3.1] }, 3);
    put('kit:robot-controller', 'armoire-charge', 'Armoire de charge', [5.6, 6.5], {}, 3);
    put('kit:signal-lamp', 'voyant-charge', 'Voyant de charge', [5.55, 2.75], { position: [5.55, 0.53, 2.75], mechanism: { type: 'lamp' } });
    put('kit:cable-reel', 'touret', 'Touret de câble', [5.55, 5.75], {}, 1);
    add(
      sign('inventaire', 'STOCK DE CANDIDATS\nNE PAS NOURRIR', [5.915, 1.75, 5.3], 'west', [1, 0.34], { background: '#a8433f' }),
      paper('fiche-inventaire', 'INVENTAIRE', ['R-01 : disponible', 'R-05 : placé', 'R-11 : placé', 'R-18 : placé (au rebut)', 'R-26 : parti sans le carton'], [5.915, 1.15, 6], 'west', [0.42, 0.58]),
      poster('affiche-recharge', 'agir-recharger', [0.085, 1.5, 5.95], 'east', [0.6, 0.6]),
      sign('sortie-basse', 'SORTIE DES CANDIDATS', [5.915, 0.72, 4.5], 'west', [0.8, 0.14], { background: '#1e8a4c' }),
    );
  },
  links: [{ from: 'capsule-depart', to: 'voyant-charge' }],
  reactions: [
    // No network yet: the phone stays silent until ZIA connects R-01 in the waiting room.
    { id: 'depart', label: 'Départ : aucun réseau', group: '00 Stockage', when: [{ on: 'level-starts' }], do: [{ do: 'zia-network', value: 0 }] },
    { id: 'reveil', label: 'R-01 reste dans sa capsule : ZIA l’appelle', group: '00 Stockage', once: true, when: [{ on: 'level-starts' }],
      do: [wait(CALL_AFTER), when([{ entity: 'zone-capsule', is: true }], [zia('Candidat R-01, votre capsule est ouverte. Avancez : je vous attends à l’écran, dans la pièce suivante.', 'neutral')])] },
    { id: 'lampe', label: 'Aide : la lampe', group: '00 Stockage', once: true, when: [{ on: 'level-starts' }],
      do: [wait(14), { do: 'if', if: { mode: 'all', terms: [{ entity: 'zone-stockage', is: true }, { robot: 'lamp', is: false }] }, then: [say('[F] : lampe. Le règlement recommande de voir où l’on roule.', 5)] }] },
  ],
  routes: [
    { id: 'ligne-stockage', profile: 'floor-line', color: 'yellow', arrows: 'forward', points: [[1.1, 4.5], [5.6, 4.5]] },
    { id: 'cable-charge-1', profile: 'cable', color: 'black', radius: 0.02, sag: 0, points: [[0.09, 0.02, 4.1, 1], [0.09, 2.5, 4.1, 1], [0.09, 2.5, 2.2, 1]] },
    { id: 'cable-charge-2', profile: 'cable', color: 'red', radius: 0.02, sag: 0, points: [[5.9, 1.55, 3.1, 2], [5.9, 2.6, 3.1, 2], [5.9, 2.6, 6.4, 2], [5.9, 1.2, 6.4, 2]] },
    { id: 'tuyau-stockage', profile: 'pipe', color: 'metal', radius: 0.06, clamps: true, points: [[0.3, 2.74, 4.5, 4], [5.7, 2.74, 4.5, 4]] },
  ],
} satisfies NiveauPart;
