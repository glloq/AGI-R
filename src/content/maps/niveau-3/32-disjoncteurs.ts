// Level 3, room 32: the breakers. The procedure of the photo, shown to the reader, arms the two
// switches; both off, then Q2, then Q1. Any other order starts again from 0 / 0, nothing is lost.
import type { Entity } from '../../room';
import { painted, poster, sign, wait, when, zia, type NiveauPart } from '../niveau-1/commun';
import { band, cladding, covering } from '../niveau-1/surfaces';
import { bleu, box, INK, lamp, lit, PROCEDURE, ROOMS, STEP, YELLOW } from './commun';

const GROUP = '32 Disjoncteurs';
/** The wiring of the order: gates out of sight, behind the capsules. */
const gate = (id: string, label: string, mechanism: object): Entity => ({ id, label, position: [4, 2.8, 13.8], size: [0.15, 0.15, 0.15], color: '#adceff', solid: false, backstage: true, mechanism } as unknown as Entity);
const is = (entity: string, value: boolean) => ({ entity, is: value });

export default {
  entities: ({ put, add }) => {
    const r = ROOMS.disjoncteurs;
    for (const [k, x] of [[0, -14], [1, -12]] as const) {
      put('switch', `q${k}`, `Disjoncteur Q${k + 1}`, [x, -6], { position: [x, 0.28, -6], size: [0.32, 0.56, 0.28], color: '#ffa844' });
      add(lit(`marque${k}`, `Q${k + 1}`, [x, 0.84, -6], 'south', [0.46, 0.22], STEP.breakers));
    }
    add(
      { ...box('lecteur', 'Lecteur de procédure', [-13, 0.48, -6.18], [1.04, 0.96, 0.08], '#365068'), mechanism: { type: 'photo-reader', code: PROCEDURE } },
      lit('lecture-h03', 'PROJETER H03 ICI', [-13, 1.16, -6.12], 'south', [1.31, 0.2], STEP.breakers),
      lit('reset-h03', 'DÉPART   0 / 0', [-13, 0.81, -6.12], 'south', [0.85, 0.13]),
      ...([['ok-0', 'Voyant : procédure lue', -13], ['ok-1', 'Voyant : Q2 d’abord', -12], ['ok-2', 'Voyant : puissance rétablie', -14]] as const).map(([id, label, x]) => lamp(id, label, [x, 0.65, -5.95], [1, 1], '#54ffae')),
      lamp('neon0', 'Néon des disjoncteurs', [-13, 3.3, -4.2], [14, 8]),
    );
    add(
      gate('secteur', 'Secteur rétabli', { type: 'latch', initial: false }), gate('formation', 'Courant et commande T', { type: 'and' }),
      gate('deux', 'Q1 et Q2 enclenchés', { type: 'and' }), gate('un-seul', 'Q1 ou Q2 enclenché', { type: 'or' }), gate('repos', 'Départ 0 / 0', { type: 'not' }),
      gate('pret', 'Procédure lue, à 0 / 0', { type: 'and' }), gate('origine', 'Séquence commencée', { type: 'latch', initial: false }),
      gate('q1-off', 'Q1 coupé', { type: 'not' }), gate('aux', 'Q2 sans Q1', { type: 'and' }), gate('inter', 'Q2 enclenché en premier', { type: 'and' }),
      gate('ordre', 'Bon ordre', { type: 'latch', initial: false }), gate('q2-off', 'Q2 coupé', { type: 'not' }), gate('correct', 'Les deux, dans l’ordre', { type: 'and' }),
      gate('bus', 'Par le conduit C1', { type: 'and' }), gate('puissance', 'Puissance rétablie', { type: 'latch', initial: false }),
    );
    // ---- Its look: yellow, black, and boards that worry nobody.
    put('kit:locker', 'meuble-11', 'Armoires de fusibles', [-15.45, -4], { position: [-15.45, 1, -4], size: [0.68, 2, 4], yaw: 0 });
    for (const [k, z] of [-7.2, -6.6].entries()) put('kit:breaker-panel', `coffret-${k + 1}`, 'Coffret électrique', [-10.13, z], { position: [-10.13, 1.35, z] }, 3);
    put('kit:battery-rack', 'batteries', 'Batteries de secours (à plat)', [-10.4, -2.1], {}, 3);
    put('kit:cable-reel', 'touret', 'Touret de câble', [-10.5, -6.9]);
    add(
      cladding('disj-fond', 'Tôle du tableau', r, 'north', [-15.92, -10.08], [0, 2.2], ['corrugated', '#7c7460']),
      covering('disj-tapis', 'Tapis isolant', [-14.8, -11.2], [-5.75, -4.9], ['rubber-floor', '#4a4c48']),
      sign('disj-danger', 'DANGER · 400 VOLTS\nET UN STAGIAIRE', [-13, 2.65, -7.915], 'south', [2.6, 0.5], { background: YELLOW, color: INK }),
      sign('disj-regle', 'EN CAS DE DOUTE, COUPER.\nEN CAS D’ERREUR, NIER.', [-10.085, 2.2, -2.2], 'west', [2, 0.44], { background: '#8d3b32' }),
      painted('sol-03', '03', [-13.9, -4.4], [0.9, 0.55], STEP.breakers),
      poster('affiche-disj', 'agir-controle', [-14.8, 1.6, -0.085], 'north'),
    );
  },
  links: [
    ['q0', 'deux', 'a'], ['q1', 'deux', 'b'], ['plan-duct-t-hatch-1', 'bus', 'b'], ['bus', 'puissance', 'set'],
    ['q0', 'un-seul', 'a'], ['q1', 'un-seul', 'b'], ['un-seul', 'repos', 'in'], ['lecteur', 'pret', 'a'], ['repos', 'pret', 'b'], ['pret', 'origine', 'set'],
    ['q0', 'q1-off', 'in'], ['q1-off', 'aux', 'a'], ['q1', 'aux', 'b'], ['origine', 'inter', 'a'], ['aux', 'inter', 'b'], ['inter', 'ordre', 'set'],
    ['q1', 'q2-off', 'in'], ['q2-off', 'ordre', 'reset'], ['deux', 'correct', 'a'], ['ordre', 'correct', 'b'], ['correct', 'bus', 'a'],
    ['lecteur', 'ok-0', 'in'], ['ordre', 'ok-1', 'in'], ['puissance', 'ok-2', 'in'], ['plan-duct-t-hatch-1', 'neon0', 'in'],
    ['puissance', 'plan-door-baie', 'in'], ['puissance', 'neon1', 'in'],
  ].map(([from, to, input]) => ({ from: from!, to: to!, input: input as 'in' })),
  memories: [{ id: 'photo-prise', label: 'R-01 a pris au moins une photo', kind: 'flag', initial: false }],
  reactions: [
    { id: 'disj-debut', label: 'Disjoncteurs : ce qu’attend le lecteur', group: GROUP, once: true, when: [{ on: 'turns-on', entity: 'zone-disjoncteurs' }],
      do: [wait(0.8), when([{ memory: 'photo-prise', is: true }],
        [bleu('Projetez la photo de H03 sur le lecteur, au centre. Il ne lit que ça. Il a essayé les romans.', 'neutral')],
        [bleu('Pas de photo de H03 ? Le conduit marche dans les deux sens. La fiche aussi.', 'concerned')])] },
    { id: 'disj-lu', label: 'La procédure est lue', group: GROUP, once: true, when: [{ on: 'turns-on', entity: 'lecteur' }],
      do: [{ do: 'sound', cue: 'success' }, wait(0.8), bleu('Procédure reconnue. Faites exactement ce qui est écrit. Dans l’ordre où c’est écrit.', 'happy')] },
    // What went wrong, said once the two switches are on for nothing; back to 0 / 0, all is possible again.
    { id: 'disj-erreur', label: 'Les deux enclenchés, mauvais ordre', group: GROUP, rerun: 'ignore', when: [{ on: 'turns-on', entity: 'deux' }],
      do: [wait(0.5), when([is('puissance', false)], [{ do: 'sound', cue: 'error' }, when([is('lecteur', false)],
        [bleu('Les deux sur ON, et rien. Normal : le lecteur n’a pas vu la procédure. Tout sur OFF, puis projetez H03.', 'neutral')],
        [bleu('Mauvais ordre. Remettez les deux sur OFF et relisez votre photo.', 'neutral')]), wait(4)])] },
    { id: 'disj-ok', label: 'Puissance rétablie : la porte des serveurs s’ouvre', group: GROUP, once: true, when: [{ on: 'turns-on', entity: 'puissance' }],
      do: [{ do: 'sound', cue: 'unlock' }, wait(1), zia('Puissance rétablie. Suivez la ligne verte jusqu’aux serveurs.', 'happy')] },
  ],
  routes: [
    { id: 'sol-2', profile: 'floor-line', color: 'yellow', style: 'double', arrows: 'forward', head: 'chevron', width: 0.13, points: [[-12, -4], [-13, -4], [-13, -5.35], [-14, -5.35]] },
    { id: 'sol-3', profile: 'floor-line', color: 'green', style: 'solid', arrows: 'forward', head: 'chevron', width: 0.13, points: [[-13, -5.25], [-13, 4.9], [-11, 4.9], [-11, 5.55]] },
    band('disj-bande', 'east', [[-10.075, 1, -4.5], [-10.075, 1, -7.9]], 'yellow', 0.05, 'hazard'),
  ],
} satisfies NiveauPart;
