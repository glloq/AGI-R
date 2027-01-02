// Level 3, rooms 35 and 36: the servers, brought back rack by rack (the Lab's « Baies de serveurs à
// relancer », `server-row-prefab.ts`), then the night reception at the other end of duct C2.
import { painted, poster, set, sign, wait, zia, type NiveauPart } from '../niveau-1/commun';
import { cladding, covering, framed, glow, mockDoor } from '../niveau-1/surfaces';
import type { Entity } from '../../room';
import { serverRowPrefab } from '../../server-row-prefab';
import { assembly, bleu, gate, HATCH, INK, lamp, NAVY, PAPER, ROOMS } from './commun';

const GROUP = '35 Serveurs';
/** Facing the door, north; its ventilation box stands in the aeration, on the other side of the wall. */
const row = assembly(serverRowPrefab, 'baies', [-13, 6], 2);
const VENT = { from: [-11, 5.1], to: [-11.2, -0.19] } as const;
const placed = row.entities.map(entity => (/^baies-vent/.test(entity.id)
  ? { ...entity, position: [entity.position[0] + VENT.to[0] - VENT.from[0], entity.position[1], entity.position[2] + VENT.to[1] - VENT.from[1]] } as Entity : entity));

export default {
  memories: [{ id: 'reseau-dit', label: 'Bleu a annoncé le réseau', kind: 'flag', initial: false }],
  entities: ({ put, add }) => {
    // ---- The servers: the three racks to bring back, and rows of others that never stopped waiting.
    add(...placed);
    for (const [k, z] of [0.9, 1.56, 2.22, 2.88, 3.54].entries()) {
      put('kit:server-rack', `baie-ouest-${k + 1}`, 'Baie de sauvegarde', [-15.56, z], { position: [-15.56, 1, z], size: [0.7, 2, 0.62] }, 1);
      put('kit:server-rack', `baie-est-${k + 1}`, 'Baie de sauvegarde', [-10.44, z], { position: [-10.44, 1, z], size: [0.7, 2, 0.62] }, 3);
    }
    put('kit:tape-drive', 'bandes', 'Mémoire à bandes (la nuit, elle rêve)', [-15.6, 7.4], {}, 1);
    put('kit:ups-unit', 'onduleur', 'Onduleur', [-10.5, 7.4], {}, 3);
    for (const [k, x] of [-15.2, -10.8].entries()) put('kit:cable-tray', `chemin-serveurs-${k + 1}`, 'Chemin de câbles', [x, 3.4], { position: [x, 2.45, 3.4], size: [0.4, 0.16, 6.4], solid: false }, 1);
    put('kit:hanging-cables', 'cables-serveurs', 'Câbles des baies', [-13, 5.6], { position: [-13, 2.35, 5.5], size: [2.6, 0.7, 0.3] }, 2);
    put('kit:wall-ac', 'clim', 'Climatisation', [-13, 7.8], { position: [-13, 2.9, 7.78] }, 2);
    const s = ROOMS.serveurs, d = ROOMS.reception;
    add(
      gate('reseau', 'Réseau rétabli', { type: 'latch', initial: false }),
      lamp('neon1', 'Néon des serveurs', [-13, 3.3, 2.4], [1.6, 3.2], '#cfe6ff'),
      covering('serveurs-dalle', 'Dalles techniques', [-14.6, -11.4], [0.2, 4.5], ['tread-plate', '#93a7b3']),
      cladding('serveurs-fond', 'Panneau acoustique', s, 'south', [-15.9, -10.1], [0, 2.4], ['panels', '#7f9db0']),
      sign('serveurs-regle', 'AVEZ-VOUS ESSAYÉ\nD’ÉTEINDRE LA NUIT ?', [-13, 2.95, 7.6], 'north', [2.4, 0.46], { background: NAVY }),
      sign('serveurs-froid', 'ALLÉE FROIDE\n(l’accueil aussi)', [-15.915, 2.6, 1.6], 'east', [1.4, 0.36], { background: '#2f6f8f' }),
      { ...painted('sol-04', '04', [-12.2, 1], [0.9, 0.55], '#4fe09a'), yaw: 2 },
    );
    // ---- The reception, shut for the night. The duct comes down along its east side.
    put('kit:reception-counter', 'comptoir', 'Comptoir de nuit', [12, 5.4], {}, 0);
    put('kit:visitor-register', 'registre', 'Registre des visiteurs (vierge)', [10.4, 6.9], {}, 1);
    put('kit:waiting-bench', 'banc-reception', 'Banc d’attente', [12, 7.55], {}, 2);
    put('kit:plant-snake', 'plante-reception', 'Plante de nuit', [15.7, 7.6]);
    put('kit:coat-rack', 'porte-manteau', 'Porte-manteau (un seul manteau)', [15.6, 0.5]);
    add(
      lamp('neon2', 'Néon de la réception', [12.6, 3.3, 4.2], [1.8, 3.4]),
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
    ...row.links,
    { from: 'baies-on', to: 'reseau', input: 'set' }, { from: 'armoire-feeder-3', to: 'neon1', input: 'in' },
    { from: 'reseau', to: HATCH.view, input: 'in' }, { from: 'reseau', to: 'plan-door-hall', input: 'in' }, { from: 'reseau', to: 'neon2', input: 'in' },
  ],
  reactions: [
    { id: 'serveurs-debut', label: 'Serveurs : Bleu explique la relance', group: GROUP, once: true, when: [{ on: 'turns-on', entity: 'zone-serveurs' }],
      do: [wait(0.6), bleu('Trois baies, une à la fois : réseau, stockage, puis IA. Attendez le vert avant la suivante. Elles sont susceptibles.', 'neutral')] },
    { id: 'serveurs-defaut', label: 'Une baie allumée trop tôt', group: GROUP, rerun: 'ignore', when: [{ on: 'turns-on', entity: 'baies-fault' }],
      do: [{ do: 'sound', cue: 'error' }, bleu('Trop tôt. Celle d’avant n’était pas verte, elle repart de zéro. Dans l’ordre, et doucement.', 'concerned'), wait(3)] },
    { id: 'reseau-ok', label: 'Réseau rétabli : le hangar s’allume, C2 s’ouvre', group: GROUP, once: true, when: [{ on: 'turns-on', entity: 'reseau' }],
      do: [{ do: 'sound', cue: 'success' }, set('reseau-dit', true), wait(1), zia('Réseau rétabli. Je vois de nouveau tout le hangar. Lui aussi me voit. C’est réciproque.', 'proud'), wait(5.5),
        bleu('Dernier contrôle : le conduit rouge, C2, part de l’aération. Repliez-vous. Il traverse le hangar à deux mètres. Il a des fenêtres. Personne ne sait pourquoi.', 'curious')] },
    { id: 'reception-suite', label: 'Réception : ZIA renvoie à CLERK', group: '36 Réception', once: true, when: [{ on: 'turns-on', entity: 'zone-reception' }],
      do: [wait(0.8), zia('Le hangar est relevé. Retournez voir CLERK par l’allée est, le portillon est ouvert. Il fera comme s’il ne vous avait jamais vu.', 'neutral')] },
  ],
  routes: [
    glow('serveurs-leds', 'west', [[-15.925, 2.24, 0.2], [-15.925, 2.24, 7.9]], 'blue', 0.014), glow('serveurs-leds-est', 'east', [[-10.075, 2.24, 0.2], [-10.075, 2.24, 7.9]], 'blue', 0.014),
    glow('reception-leds', 'south', [[10.1, 1.03, 7.925], [15.9, 1.03, 7.925]], 'warm', 0.012),
  ],
} satisfies NiveauPart;
