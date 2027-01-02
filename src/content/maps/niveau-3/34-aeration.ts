// Level 3, room 34: the aeration (greg, 2026-12-27: « des conduits dans tous les sens »). C1 comes in,
// the ventilation starts here and opens the servers; the red duct C2 leaves from here once the network is back.
import { sign, wait, zia, type NiveauPart } from '../niveau-1/commun';
import { band } from '../niveau-1/surfaces';
import type { Entity } from '../../room';
import { bars, bleu, box, gate, INK, lamp, lit, NAVY, STEP, YELLOW } from './commun';

const GROUP = '34 Aération', TIN = '#b4bec4', sheet = { surface: { material: 'panels' as const, tint: '#aeb9bf', scale: 0.5, emission: 0.03 } };
/** Air, once the ventilation runs, out of a grille. */
const blows = (to: string) => ({ particles: [{ kind: 'dust', at: [0, 0, 0], to, amount: 10, size: 0.05, speed: 0.9, life: 1.6, spread: 0.3, area: 0.15, color: '#dfe9ee', when: 'signal', on: 'baies-cooling' }] }) as Partial<Entity>;

export default {
  entities: ({ put, add }) => {
    // The big ducts under the ceiling, their flanges every metre and a half: they go through to the servers.
    const y = 2.98, along = (x: number, from: number, to: number) => {
      const flanges = Math.floor((to - from) / 1.5);
      return [[[x, y, (from + to) / 2], [0.56, 0.56, to - from]] as const, ...Array.from({ length: flanges }, (_, k) => [[x, y, from + (k + 0.5) * (to - from) / flanges], [0.64, 0.64, 0.06]] as const)];
    };
    add(
      ...bars('gaines-hautes', 'Gaines du plafond', TIN, sheet.surface, [...along(-13.7, -7.86, -0.08), ...along(-10.42, -7.86, -0.08)]),
      ...bars('gaines-serveurs', 'Gaines du plafond', TIN, sheet.surface, [...along(-13.7, 0.08, 4), ...along(-10.42, 0.08, 4)]),
      ...bars('gaine-travers', 'Gaine du plafond', TIN, sheet.surface, [[[-12.06, y - 0.02, -1.3], [2.68, 0.5, 0.5]], [[-12.4, y - 0.02, -1.3], [0.06, 0.6, 0.6]], [[-11.4, y - 0.02, -1.3], [0.06, 0.6, 0.6]], [[-15, y - 0.02, -6.6], [1.8, 0.5, 0.5]], [[-15, y - 0.02, -6.6], [0.06, 0.6, 0.6]]]),
    );
    add(...bars('gaine-basse-1', 'Gaine à mi-hauteur', '#9fb0b8', { material: 'panels', tint: '#99a9b0', scale: 0.5, emission: 0.03 }, [
      [[-14.4, 2.45, -5.7], [3, 0.42, 0.42]], [[-15.2, 2.45, -5.7], [0.06, 0.5, 0.5]], [[-13.4, 2.45, -5.7], [0.06, 0.5, 0.5]], [[-12.7, 2.45, -6.7], [0.42, 0.42, 2.42]], [[-12.7, 2.45, -6.9], [0.5, 0.5, 0.06]],
    ]));
    // Along the walls, low enough for R-01 to look at: a duct for every direction.
    add(
      ...bars('gaine-est', 'Gaine murale', '#9fb0b8', { material: 'panels', tint: '#99a9b0', scale: 0.5, emission: 0.03 }, [
        [[-10.32, 1.95, -2.3], [0.42, 0.42, 4.2]], [[-10.32, 1.95, -1], [0.5, 0.5, 0.06]], [[-10.32, 1.95, -2.4], [0.5, 0.5, 0.06]], [[-10.32, 1.95, -3.8], [0.5, 0.5, 0.06]], [[-10.32, 2.45, -0.4], [0.42, 0.62, 0.42]],
      ]),
      ...bars('gaine-nord', 'Gaine murale', TIN, sheet.surface, [
        [[-14.7, 1.2, -7.72], [1.9, 0.4, 0.4]], [[-14.2, 1.2, -7.72], [0.06, 0.48, 0.48]], [[-15.45, 2.1, -7.72], [0.4, 1.4, 0.4]], [[-15.45, 2, -7.72], [0.48, 0.06, 0.48]],
      ]),
      ...bars('gaine-sud', 'Gaine murale', '#8fa0a8', { material: 'panels', tint: '#8a9ba3', scale: 0.5, emission: 0.03 }, [
        [[-14.6, 1.85, -0.3], [1.3, 0.36, 0.36]], [[-14.1, 1.05, -0.3], [0.36, 1.3, 0.36]], [[-14.1, 1.2, -0.3], [0.44, 0.06, 0.44]], [[-14.6, 1.85, -0.3], [0.06, 0.44, 0.44]],
      ]),
    );
    /** A grille of the decor: the cover of the kit, without the door it can be. */
    const grille = (id: string, label: string, [x, y, z]: readonly [number, number, number], turns: number, to: string) => {
      delete put('kit:vent-cover', id, label, [x, z], { position: [x, y, z], solid: false, ...blows(to) }, turns).mechanism;
    };
    // Risers: from the ducts of the ceiling down to the floor.
    add(
      box('colonne-1', 'Colonne d’air', [-15.55, 1.29, -1.1], [0.62, 2.58, 0.62], TIN, sheet), box('colonne-2', 'Colonne d’air', [-10.42, 1.34, -5.4], [0.62, 2.68, 0.62], TIN, sheet),
      box('colonne-3', 'Colonne d’air', [-13.45, 1.34, -7.55], [0.62, 2.68, 0.62], TIN, sheet), box('caisson', 'Caisson de brassage', [-14.98, 3, -1.3], [1.9, 0.8, 1.2], '#8d9aa1', sheet),
    );
    grille('grille-1', 'Grille de la colonne', [-15.22, 0.4, -1.1], 1, 'front');
    grille('grille-2', 'Grille de la colonne', [-10.75, 0.4, -5.4], 3, 'front');
    grille('grille-3', 'Grille de la colonne', [-13.45, 0.4, -7.22], 0, 'front');
    // False hatches, low: they lead nowhere, and say so.
    for (const [k, z] of [-6.9, -2.3].entries()) grille(`fausse-trappe-${k + 1}`, 'Trappe condamnée', [-15.9, 0.3, z], 1, 'front');
    put('kit:centrifugal-fan', 'centrale', 'Centrale d’air', [-10.75, -3.9], { position: [-10.65, 0.55, -3.95], size: [0.9, 1.1, 1.1] }, 3);
    put('kit:extractor-fan', 'extracteur', 'Extracteur', [-11.6, -7.9], { position: [-11, 1.5, -7.85], size: [0.7, 0.7, 0.14] });
    put('kit:control-console', 'pupitre-air', 'Pupitre de l’aération', [-10.5, -6.9], {}, 3);
    // The big fan of the west wall: it turns once the ventilation runs.
    add(
      box('ventilateur-fond', 'Bouche du grand ventilateur', [-15.9, 1.75, -4.3], [0.04, 1.6, 1.6], '#20282d', { solid: false, surface: { material: 'plaster', tint: '#20282d' } }),
      { ...box('helice', 'Grand ventilateur', [-15.8, 1.75, -4.3], [0.06, 1.44, 1.44], '#d9a632', { surface: { material: 'plaster', tint: '#c9992e' } }),
        mesh: { robot: false, camera: false, optics: false }, colliders: [{ min: [0, 0.42, 0], max: [1, 0.58, 1] }, { min: [0, 0, 0.42], max: [1, 1, 0.58] }] } as unknown as Entity,
      box('ventilateur-barre', 'Garde du ventilateur', [-15.72, 1.75, -4.3], [0.03, 1.7, 0.05], '#5b666d'), box('ventilateur-barre-2', 'Garde du ventilateur', [-15.72, 1.75, -4.3], [0.03, 0.05, 1.7], '#5b666d'),
      gate('helice-tourne', 'Le grand ventilateur tourne', { type: 'animation', clip: 'ventilation', mode: 'follow' }),
      lamp('aeration-neon', 'Néon de l’aération', [-13, 3.6, -3.4], [1.5, 3], '#e4f1f5'),
      // Low, it lights the ducts from below: from the floor R-01 mostly sees their undersides.
      lamp('aeration-bas', 'Rampe basse de l’aération', [-14.6, 0.12, -2.2], [0.8, 2.2], '#d5ecf2'),
      lit('plaque-c2', 'C2 · CONDUIT ROUGE', [-15, 0.56, -6.03], 'north', [0.7, 0.16], STEP.duct, '#10202c'),
      lit('plaque-vent', '03 · VENTILATION', [-11.2, 0.98, -0.09], 'north', [0.9, 0.18], STEP.air, '#10202c'),
      lit('plaque-serveurs', '04 · SERVEURS', [-13, 2.35, -0.09], 'north', [1.4, 0.22], STEP.servers, '#10202c'),
      sign('air-nom', 'AÉRATION\nNE PAS RESPIRER SANS BADGE', [-12.2, 1.75, -7.915], 'south', [1.6, 0.42], { background: NAVY }),
      sign('air-regle', 'TOUS LES CONDUITS MÈNENT AILLEURS', [-10.085, 1.7, -2.1], 'west', [1.7, 0.24], { background: YELLOW, color: INK }),
    );
  },
  links: [
    { from: 'armoire-feeder-3', to: 'aeration-neon', input: 'in' }, { from: 'armoire-feeder-3', to: 'aeration-bas', input: 'in' }, { from: 'baies-cooling', to: 'helice-tourne', input: 'start' }, { from: 'baies-cooling', to: 'plan-door-serveurs', input: 'in' },
  ],
  reactions: [
    { id: 'air-debut', label: 'Aération : ZIA compte les conduits', group: GROUP, once: true, when: [{ on: 'turns-on', entity: 'zone-aeration' }],
      do: [wait(0.8), zia('L’aération. Tous ces conduits mènent quelque part, sauf ceux qui mènent ici. Lancez la ventilation : les serveurs attendent derrière la porte.', 'curious')] },
    { id: 'air-ok', label: 'La ventilation tourne, la porte des serveurs s’ouvre', group: GROUP, once: true, when: [{ on: 'turns-on', entity: 'baies-cooling' }],
      do: [{ do: 'sound', cue: 'unlock' }, wait(1), bleu('Ah. De l’air. Les serveurs sont ouverts, ligne verte.', 'happy')] },
  ],
  routes: [
    { id: 'sol-4', profile: 'floor-line', color: 'yellow', style: 'double', arrows: 'forward', head: 'chevron', width: 0.13, points: [[-12, -5.4], [-12, -1.4], [-11.4, -1.4], [-11.4, -0.8]] },
    { id: 'sol-4b', profile: 'floor-line', color: 'green', style: 'solid', arrows: 'forward', head: 'chevron', width: 0.13, points: [[-11.8, -1], [-13, -1], [-13, 3.6]] },
    { id: 'sol-5', profile: 'floor-line', color: 'red', style: 'double', arrows: 'forward', head: 'chevron', width: 0.13, points: [[-13.3, -0.8], [-13.3, -5], [-13.3, -6.8], [-15, -6.8], [-15, -6.2]] },
    band('aeration-bande', 'east', [[-15.925, 0.9, -0.2], [-15.925, 0.9, -3.3]], 'yellow', 0.04, 'hazard'),
  ],
} satisfies NiveauPart;

export const fanClip = {
  id: 'ventilation', label: 'Grand ventilateur', duration: 4, loop: 'loop', end: 'hold', autoplay: false,
  tracks: [{ id: 'tourne', type: 'behaviour', enabled: true, targets: ['helice'], property: 'transform.rotation', behaviour: 'spin', params: { axis: 'x', speed: 270 }, start: 0 }],
};
