// Level 3, room 37, off the path: where the night shift rests. Nothing to do there, everything to see.
import { framed } from '../niveau-1/surfaces';
import { sign, wait, type NiveauPart } from '../niveau-1/commun';
import { covering } from '../niveau-1/surfaces';
import { bleu, INK, lamp, PAPER, YELLOW } from './commun';

export default {
  entities: ({ put, add }) => {
    put('kit:bunk-bed', 'lit-1', 'Couchette (équipiers 1 et 2)', [14.95, -7.4]);
    put('kit:bunk-bed', 'lit-2', 'Couchette (équipiers 3 et 4)', [14.95, -5.6]);
    for (const [k, wreck, x, z, turns] of [[1, 'headless', 12.2, -7.5, 0], [2, 'tipped', 11.4, -7.5, 0], [3, 'crushed', 10.45, -5.6, 1]] as const) {
      put(`kit:wreck-${wreck}`, `dormeur-${k}`, `Équipier ${k} (en arrêt, au propre)`, [x, z], {}, turns);
    }
    put('kit:canteen-table', 'table-repos', 'Table de la pause', [12.4, -3.4]);
    put('kit:coffee-machine', 'cafe', 'Machine à café (décaféiné)', [12.4, -3.4], { position: [12.4, 0.925, -3.4] });
    put('kit:robot-lockers', 'casiers-repos', 'Casiers de l’équipe', [10.35, -1.5], {}, 1);
    put('kit:alarm-clock', 'reveil', 'Réveil (désactivé d’un commun accord)', [15.6, -4], { position: [15.6, 0.07, -4] });
    add(
      lamp('veilleuse', 'Veilleuse', [13, 2.7, -4.6], [1.5, 3], '#b9b4ff'),
      covering('repos-tapis', 'Tapis de repos', [10.9, 13.9], [-5, -1.8], ['carpet', '#8a80c9']),
      sign('repos-silence', 'SILENCE\nL’ÉQUIPE DE NUIT DORT LA NUIT', [12.3, 2.15, -7.915], 'south', [2.8, 0.5], { background: '#3b3f6b' }),
      sign('repos-planning', 'PLANNING DE NUIT\nLUN  repos      MAR  repos\nMER  repos      JEU  R-01\nVEN  R-01      SAM  R-01', [10.085, 1.75, -3.6], 'east', [1.9, 0.9], { background: PAPER, color: INK, align: 'left' }),
      sign('repos-record', 'NUITS SANS INCIDENT : 0\nNUITS SANS TÉMOIN : 412', [15.915, 1.9, -2.4], 'west', [2, 0.46], { background: YELLOW, color: INK }),
      framed('repos-photo', 'L’équipe de nuit, de dos', 'team-photo', [14, 1.6, -0.085], 'north', [1.2, 0.8]),
    );
  },
  links: [{ from: 'armoire-feeder-2', to: 'veilleuse', input: 'in' }],
  reactions: [{ id: 'repos-chut', label: 'Repos : Bleu chuchote', group: '37 Repos', once: true, when: [{ on: 'turns-on', entity: 'zone-repos' }],
    do: [wait(0.8), bleu('Chut. Ils récupèrent de la nuit dernière, où ils récupéraient déjà. Ne touchez pas au réveil.', 'sleepy')] }],
} satisfies NiveauPart;
