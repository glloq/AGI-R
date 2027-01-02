// Level 1, room 00: the store where R-01 wakes up, folded in its capsule, in the dark (docs/183).
// The player learns to roll, to light the lamp, and to leave by the low opening. ZIA says one thing here, by
// the loudspeaker over that opening, to an R-01 that stays in its capsule (greg, 2026-12-27).
import { CAPSULE_SIZE } from '../../capsule';
import { say } from '../../demos/demo-kit';
import { shelvingBoards } from '../../../geometry/shelving';
import type { Entity } from '../../room';
import { form } from './surfaces';
import { paper, poster, sign, wait, when, zia, zone, type NiveauPart } from './commun';

/** The racks: the adjustable shelving, three shelves of three places each; the bay R-01 wakes up in keeps its bottom free. */
const RACK = { w: 2.02, h: 2.1, d: 0.62, n: 4, style: 1 } as const, BAY = { ...RACK, n: 3, low: 0.6 } as const;
const SHELVES = shelvingBoards(RACK).slice(0, 3), BAY_SHELVES = shelvingBoards(BAY).slice(0, 2);
const rack = (id: string, label: string, [x, z]: readonly [number, number], params: Record<string, number>, yaw: number, solid = true): Entity =>
  ({ ...form(id, label, 'shelving', params, [x, RACK.h / 2, z], '#3f6ea8', { solid, surface: undefined }), yaw, ...(yaw % 2 ? { size: [RACK.d, RACK.h, RACK.w] } : {}) }) as Entity;

/** Numbers of the capsules still shut on the racks (« 02 », « 17 »…). None (greg, 2027-01-02): all the others are there, open and empty. */
const STILL_SHUT: readonly string[] = [];
/** Every place of the racks: its number, the height of its shelf, where its capsule stands and the side it looks to. */
const PLACES: readonly { readonly number: string; readonly y: number; readonly at: readonly [x: number, z: number]; readonly way: 'east' | 'south' | 'north' }[] = (() => {
  let serial = 1;
  const places = (y: number, way: 'east' | 'south' | 'north', at: (k: number) => readonly [number, number], across = [-0.62, 0, 0.62]) =>
    across.map(k => ({ y, way, at: at(k), number: String(++serial).padStart(2, '0') }));
  return [
    // Beside R-01, then over it.
    ...places(0, 'east', k => [0.44, 4.5 + k], [-0.62, 0.62]), ...BAY_SHELVES.flatMap(y => places(y, 'east', k => [0.44, 4.5 + k])),
    ...[1.75, 3.85].flatMap(x => SHELVES.flatMap(y => places(y, 'south', k => [x + k, 2.42]))),
    ...SHELVES.flatMap(y => places(y, 'north', k => [1.75 + k, 6.58])),
  ];
})();

/** Seconds from the start before ZIA calls an R-01 that has not moved: the boot opens the capsule before the first one, the Lab in the first 1.6. */
export const CALL_AFTER = 4;

export default {
  entities: ({ put, add }) => {
    // R-01's capsule is one place among others: the bottom of a bay, between two of the same.
    put('capsule', 'capsule-depart', 'Capsule R-01', [0.47, 4.5], { mechanism: { type: 'capsule', start: true, opening: 'facade', standUp: false, raiseHead: true } }, 1);
    // Its box would hold R-01 in: the capsule stops it, not the rack.
    add(rack('rayon-ouest', 'Rayonnage à capsules', [0.4, 4.5], BAY, 1, false));
    for (const [id, name, x, z, turns] of [['rayon-nord-1', 'A1', 1.75, 2.42, 0], ['rayon-nord-2', 'A2', 3.85, 2.42, 0], ['rayon-sud-1', 'B1', 1.75, 6.58, 2]] as const) {
      add(
        rack(id, 'Rayonnage à capsules', [x, z], RACK, turns),
        sign(`${id}-plaque`, `LOT ${name} · CANDIDATS`, [x, 2.1, turns ? 6.265 : 2.735], turns ? 'north' : 'south', [0.9, 0.14], { background: '#22262a' }),
      );
    }
    // On every place, its capsule: open, its robot gone.
    for (const { number, y, at: [x, z], way } of [...PLACES, { number: '01', y: 0, at: [0.44, 4.5], way: 'east' } as const]) {
      const low = y < 0.5 && way === 'east' ? 0.575 : y - 0.025;
      add(sign(`numero-r${number}`, `R-${number}`, way === 'east' ? [0.716, low, z] : [x, Math.max(low, 0.06), way === 'south' ? 2.736 : 6.264], way, [0.16, 0.045], { background: '#e6dcc0', color: '#1b1f23' }));
      if (number === '01') continue;
      const turns = { east: 1, south: 0, north: 2 }[way], out = { east: [0.18, 0], south: [0, 0.18], north: [0, -0.18] }[way] as [number, number];
      if (STILL_SHUT.includes(number)) put('kit:capsule-crate', `capsule-r${number}`, `Capsule R-${number}`, [x, z], { position: [x, y + 0.24, z] }, turns);
      else put('kit:capsule-crate-open', `capsule-r${number}`, `Capsule R-${number}, ouverte et vide`, [x + out[0], z + out[1]], { position: [x + out[0], y + 0.28, z + out[1]] }, turns);
    }
    // The delivery bay, where people worked: the shutter, the last pallet, the packing table.
    put('kit:pallet', 'palette', 'Palette vide', [4.1, 6.25], { size: [1.2, 0.15, 0.8], position: [4.1, 0.075, 6.25] });
    put('kit:hand-truck', 'diable', 'Diable', [5.25, 6.7], {}, 2);
    add({ ...form('table-emballage', 'Table d’emballage', 'worktable', { w: 1.3, h: 0.9, d: 0.6, legs: 1, style: 1 }, [5.6, 0.45, 2.85], '#8a6a45', { solid: true, surface: undefined }), yaw: 1, size: [0.6, 0.9, 1.3] } as Entity);
    put('kit:file-stack', 'bons-livraison', 'Bons de livraison (tous signés)', [5.6, 2.55], { position: [5.6, 0.99, 2.55] }, 1);
    put('kit:cardboard-box', 'carton-mousse', 'Carton de mousse de calage', [5.6, 3.1], { position: [5.6, 1.05, 3.1] }, 1);
    put('kit:scattered-papers', 'notices', 'Notices « À déballer avec égards »', [3.5, 3.55], {}, 1);
    put('kit:fire-extinguisher', 'extincteur-stock', 'Extincteur', [3, 6.86], { position: [3, 0.9, 6.84] }, 2);
    // The safety light over the shutter, never switched off: the empty capsules show in the dark.
    put('kit:cage-lamp', 'hublot-secours', 'Hublot de secours', [4.1, 6.84], { position: [4.1, 2.42, 6.8], size: [0.28, 0.18, 0.18] });
    add({ id: 'lumiere-secours', label: 'Lumière de secours', position: [4.1, 2.3, 6.5], size: [0.06, 0.06, 0.06], color: '#ffb463', solid: false,
      mechanism: { type: 'light', kind: 'point', style: 'bulb', intensity: 0.85, range: 6, on: true, shadows: false } } as unknown as Entity);
    // ZIA's only way in: no network here, a loudspeaker over the way out, in sight of the capsule.
    put('speaker', 'voix-stockage', 'Haut-parleur du stockage', [5.88, 4.5], { position: [5.88, 1.15, 4.5], mechanism: { type: 'speaker', message: 'Avancez jusqu’à l’écran, dans la pièce suivante.', tones: '2464', seconds: 5 } }, 3);
    add(zone('zone-capsule', 'Zone · R-01 dans sa capsule', [0.47, 0.3, 4.5], [CAPSULE_SIZE[2], 0.6, CAPSULE_SIZE[0]]));
    // What feeds the capsules: a charger, a panel.
    put('kit:breaker-panel', 'tableau-electrique', 'Tableau électrique', [5.87, 3.75], { position: [5.87, 1.4, 3.75] }, 3);
    put('kit:battery-rack', 'chargeur-1', 'Module de charge', [5.55, 5.5], {}, 3);
    put('kit:signal-lamp', 'voyant-charge', 'Voyant de charge', [5.55, 5.5], { position: [5.55, 0.53, 5.5], mechanism: { type: 'lamp' } });
    add(
      sign('inventaire', 'STOCK DE CANDIDATS\nRESTE : 1', [5.915, 1.75, 5.5], 'west', [1, 0.34], { background: '#a8433f' }),
      paper('fiche-inventaire', 'INVENTAIRE', ['R-01 : disponible (voir pourquoi)', 'R-02 à R-36 : placés', '', 'Réassort : annulé', 'Capsules : consignées'], [5.915, 1.5, 6.35], 'west', [0.42, 0.58]),
      poster('affiche-recharge', 'agir-recharger', [0.085, 1.5, 6.05], 'east', [0.6, 0.6]),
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
    { id: 'cable-charge-2', profile: 'cable', color: 'red', radius: 0.02, sag: 0, points: [[5.9, 1.65, 3.75, 2], [5.9, 2.6, 3.75, 2], [5.9, 2.6, 5.1, 2], [5.9, 0.4, 5.1, 2]] },
    { id: 'quai-livraison', profile: 'floor-line', color: 'yellow', width: 0.08, points: [[3.2, 6.9], [3.2, 5.6], [5, 5.6], [5, 6.9]] },
    { id: 'tuyau-stockage', profile: 'pipe', color: 'metal', radius: 0.06, clamps: true, points: [[0.3, 2.74, 4.5, 4], [5.7, 2.74, 4.5, 4]] },
  ],
} satisfies NiveauPart;
