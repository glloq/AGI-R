// Level 1, room 00: the store where R-01 wakes up, folded in its capsule, in the dark (docs/183).
// Nobody speaks here: the player learns to roll, to light the lamp, and to leave by the low opening.
import { say } from '../../demos/demo-kit';
import { box, paper, poster, sign, wait, type NiveauPart } from './commun';

/** The other capsules, asleep on their shelves: [x, height of the shelf, z]. */
const SHELVES = [0.42, 0.98, 1.54] as const;

export default {
  entities: ({ put, add }) => {
    put('capsule', 'capsule-depart', 'Capsule R-01', [0.47, 4.5], { mechanism: { type: 'capsule', start: true, opening: 'facade', standUp: false } }, 1);
    add(sign('capsule-numero', 'R-01', [0.085, 0.85, 4.5], 'east', [0.5, 0.22], { background: '#d8a820', color: '#1b1f23' }));
    // Two bays of the same capsules on each long wall: the same model, none of them opens.
    let serial = 2;
    for (const [side, z, turns] of [['nord', 2.42, 0], ['sud', 6.58, 2]] as const) {
      for (const [bay, x] of [1.75, 3.85].entries()) {
        const id = `rayon-${side}-${bay + 1}`;
        for (const post of [-0.98, 0.98]) add(box(`${id}-montant-${post < 0 ? 'g' : 'd'}`, 'Montant de rayonnage', [x + post, 1.1, z], [0.06, 2.2, 0.6], '#3f6ea8'));
        for (const [level, y] of SHELVES.entries()) {
          add(box(`${id}-tablette-${level + 1}`, 'Tablette de rayonnage', [x, y - 0.025, z], [1.92, 0.05, 0.62], '#d07a2c'));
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
    // What feeds them: chargers, a cabinet, a panel.
    put('kit:battery-rack', 'chargeur-1', 'Module de charge', [5.55, 2.75], {}, 3);
    put('kit:battery-rack', 'chargeur-2', 'Module de charge', [5.55, 3.55], {}, 3);
    put('kit:breaker-panel', 'tableau-electrique', 'Tableau électrique', [5.87, 3.1], { position: [5.87, 1.3, 3.1] }, 3);
    put('kit:robot-controller', 'armoire-charge', 'Armoire de charge', [5.6, 6.5], {}, 3);
    put('kit:signal-lamp', 'voyant-charge', 'Voyant de charge', [5.55, 2.75], { position: [5.55, 0.53, 2.75], mechanism: { type: 'lamp' } });
    put('kit:cable-reel', 'touret', 'Touret de câble', [5.55, 5.75], {}, 1);
    add(
      sign('inventaire', 'STOCK DE CANDIDATS\nNE PAS NOURRIR', [5.915, 1.75, 5.3], 'west', [1, 0.34], { background: '#a8433f' }),
      paper('fiche-inventaire', 'INVENTAIRE', ['R-01 : disponible', 'R-05 : placé', 'R-11 : placé', 'R-18 : placé (au rebut)', 'R-26 : en réflexion'], [5.915, 1.15, 6], 'west', [0.42, 0.58]),
      poster('affiche-recharge', 'agir-recharger', [0.085, 1.5, 5.6], 'east', [0.6, 0.6]),
      sign('sortie-basse', 'SORTIE DES CANDIDATS', [5.915, 0.72, 4.5], 'west', [0.8, 0.14], { background: '#1e8a4c' }),
    );
  },
  links: [{ from: 'capsule-depart', to: 'voyant-charge' }],
  reactions: [
    // No network yet: the phone stays silent until ZIA connects R-01 in the waiting room.
    { id: 'depart', label: 'Départ : aucun réseau', group: '00 Stockage', when: [{ on: 'level-starts' }], do: [{ do: 'zia-network', value: 0 }] },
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
