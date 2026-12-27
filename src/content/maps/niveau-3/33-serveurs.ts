// Level 3, rooms 33 and 34: the servers, restarted by one switch, then the night reception at the
// other end of duct C2.
import { painted, poster, set, sign, wait, zia, type NiveauPart } from '../niveau-1/commun';
import { cladding, covering, framed, glow, mockDoor } from '../niveau-1/surfaces';
import type { Entity } from '../../room';
import { bleu, HATCH, INK, lamp, lit, NAVY, PAPER, ROOMS, STEP } from './commun';

const gate = (id: string, label: string, mechanism: object): Entity => ({ id, label, position: [4, 2.8, 13.8], size: [0.15, 0.15, 0.15], color: '#adceff', solid: false, backstage: true, mechanism } as unknown as Entity);

export default {
  memories: [{ id: 'reseau-dit', label: 'Bleu a annoncé le réseau', kind: 'flag', initial: false }],
  entities: ({ put, add }) => {
    // ---- 4. The servers.
    put('kit:server-rack', 'serveur', 'Serveur principal', [-11, 6.8], { position: [-11, 1, 6.8], size: [1.2, 2, 0.9], yaw: 2 });
    put('kit:server-rack', 'meuble-10', 'Baie de sauvegarde', [-15.45, 1.85], { position: [-15.45, 0.95, 1.85], size: [0.7, 1.9, 2], yaw: 0 });
    put('switch', 'boot', 'Redémarrage des serveurs', [-11, 6], { position: [-11, 0.28, 6], size: [0.32, 0.56, 0.28], color: '#ffa844' }, 2);
    put('kit:tape-drive', 'bandes', 'Mémoire à bandes (la nuit, elle rêve)', [-10.45, 1.2], {}, 3);
    put('kit:wall-ac', 'clim', 'Climatisation', [-15.8, 5], { position: [-15.8, 2.7, 5] }, 1);
    const s = ROOMS.serveurs, d = ROOMS.reception;
    add(
      gate('online', 'Puissance et serveurs', { type: 'and' }), gate('reseau', 'Réseau rétabli', { type: 'latch', initial: false }),
      lit('boot-txt', '04 · SERVEURS', [-11, 0.98, 6.33], 'north', [1.18, 0.21], STEP.servers),
      lit('plaque-r', 'C2 · RÉSEAU', [-14, 0.48, 6.03], 'south', [0.88, 0.22], STEP.duct),
      lamp('neon1', 'Néon des serveurs', [-13, 3.3, 4], [14, 8], '#cfe6ff'),
      cladding('serveurs-ouest', 'Panneau acoustique', s, 'west', [3.2, 7.9], [0, 2.2], ['panels', '#7f9db0']),
      covering('serveurs-dalle', 'Dalles techniques', [-12.4, -10.1], [5.1, 6.3], ['tread-plate', '#93a7b3']),
      sign('serveurs-regle', 'AVEZ-VOUS ESSAYÉ\nD’ÉTEINDRE LA NUIT ?', [-13, 2.6, 7.915], 'north', [2.4, 0.46], { background: NAVY }),
      { ...painted('sol-04', '04', [-12.2, 4.4], [0.9, 0.55], STEP.servers), yaw: 2 },
    );
    // ---- The reception, shut for the night. The duct comes down along its east side.
    put('kit:reception-counter', 'comptoir', 'Comptoir de nuit', [12, 5.4], {}, 0);
    put('kit:visitor-register', 'registre', 'Registre des visiteurs (vierge)', [10.4, 6.9], {}, 1);
    put('kit:waiting-bench', 'banc-reception', 'Banc d’attente', [12, 7.55], {}, 2);
    put('kit:plant-snake', 'plante-reception', 'Plante de nuit', [15.7, 7.6]);
    put('kit:coat-rack', 'porte-manteau', 'Porte-manteau (un seul manteau)', [15.6, 0.5]);
    add(
      lamp('neon2', 'Néon de la réception', [12.6, 3.3, 4.2], [10, 8]),
      covering('reception-tapis', 'Paillasson', [10.1, 11.1], [0.45, 1.55], ['carpet', '#7a3f48']),
      cladding('reception-lambris', 'Lambris', d, 'south', [10.08, 15.92], [0, 1], ['wood', '#a67a5c']),
      sign('reception-nom', 'RÉCEPTION\nOUVERTE LE JOUR. IL FAIT NUIT.', [12, 2.4, 7.915], 'north', [2.8, 0.5], { background: PAPER, color: INK }),
      framed('employe-nuit', 'Employé de la nuit', 'portrait', [15.915, 1.7, 2.6], 'west', [0.62, 0.8]),
      sign('employe-nuit-nom', 'EMPLOYÉ DE LA NUIT\n(portrait fait dans le noir)', [15.915, 1.12, 2.6], 'west', [1, 0.22], { background: '#c9992e', color: '#2a1d08', font: 'serif' }),
      ...mockDoor('sortie-jour', 'human', 'SORTIE\nDEMAIN', 'east', [15.925, 5]),
      sign('repos-nom', 'REPOS · ÉQUIPE DE NUIT\nCHUT', [13.2, 1.8, 0.085], 'south', [1.4, 0.36], { background: '#3b3f6b' }),
      poster('affiche-reception', 'agir-pause', [14.6, 1.75, 0.085], 'south'),
    );
  },
  links: [
    { from: 'puissance', to: 'online', input: 'a' }, { from: 'boot', to: 'online', input: 'b' }, { from: 'online', to: 'reseau', input: 'set' },
    { from: 'reseau', to: HATCH.view, input: 'in' }, { from: 'reseau', to: 'plan-door-hall', input: 'in' }, { from: 'reseau', to: 'neon2', input: 'in' },
  ],
  reactions: [
    { id: 'reseau-ok', label: 'Réseau rétabli : le hangar s’allume, C2 s’ouvre', group: '33 Serveurs', once: true, when: [{ on: 'turns-on', entity: 'reseau' }],
      do: [{ do: 'sound', cue: 'success' }, set('reseau-dit', true), wait(1), zia('Réseau rétabli. Je vois de nouveau tout le hangar. Lui aussi me voit. C’est réciproque.', 'proud'), wait(5.5),
        bleu('Dernier contrôle : la ligne rouge, repliez-vous et prenez C2. Il traverse le hangar à deux mètres. Il a des fenêtres. Personne ne sait pourquoi.', 'curious')] },
  ],
  routes: [
    { id: 'sol-4', profile: 'floor-line', color: 'red', style: 'double', arrows: 'forward', head: 'chevron', width: 0.13, points: [[-11, 5.55], [-12, 5.55], [-12, 6.8], [-14, 6.8], [-14, 6]] },
    glow('serveurs-leds', 'west', [[-15.925, 2.24, 3.2], [-15.925, 2.24, 7.9]], 'blue', 0.014),
    glow('reception-leds', 'south', [[10.1, 1.03, 7.925], [15.9, 1.03, 7.925]], 'warm', 0.012),
  ],
} satisfies NiveauPart;
