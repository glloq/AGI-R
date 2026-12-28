// Level 3, room 32: the transformer room (greg, 2026-12-27). The mains are dead: the cabinet of the
// Lab « Armoire de secours et groupe diesel » (`diesel-cabinet-prefab.ts`) starts the diesel set and
// gives the hangar its light back, a zone per feeder. Its diagram says the order; ZIA says what went wrong.
import { dieselCabinet } from '../../diesel-cabinet-prefab';
import { piece } from '../../demos/demo-kit';
import { painted, poster, sign, wait, when, zia, type NiveauPart } from '../niveau-1/commun';
import { band, cladding, covering } from '../niveau-1/surfaces';
import { assembly, bleu, gate, INK, lamp, lit, ROOMS, STEP, YELLOW } from './commun';

const GROUP = '32 Transformateur';
const cabinet = assembly(dieselCabinet(['HANGAR', 'GUICHET', 'SERVEURS']), 'armoire', [-0.9, -13.92]);
/** What each mistake gets for an answer: the rule it broke, in the words of the room. */
const mistake = (id: string, label: string, signal: string, words: string) => ({
  id: `armoire-${id}`, label: `Armoire : ${label}`, group: GROUP, rerun: 'ignore' as const, when: [{ on: 'turns-on' as const, entity: `armoire-${signal}` }],
  do: [when([{ entity: 'armoire-on', is: false }], [{ do: 'sound', cue: 'error' }, zia(words, 'neutral'), wait(3)])],
});

export default {
  entities: ({ structure, put, add }) => {
    const r = ROOMS.transfo;
    // The exhaust and the engine shake while it runs; its sound is on its light (a lamp can hum).
    add(...cabinet.entities.map(entity => (entity.id === 'armoire-engine-lamp' ? { ...entity, soundReach: 9, soundEvents: { start: 'son-diesel-depart', run: 'son-diesel-marche', stop: 'son-diesel-arret' } } as typeof entity : entity)));
    add(
      gate('secteur', 'Courant rétabli', { type: 'latch', initial: false }),
      { ...gate('groupe-tremble', 'Le groupe tremble quand il tourne', { type: 'animation', clip: 'groupe-marche', mode: 'follow' }) },
      { ...lamp('transfo-secours', 'Éclairage sur batterie', [-0.9, 2.5, -12.6], [5, 6], '#ffc98a'), mechanism: { type: 'light', kind: 'point', style: 'strip', intensity: 5, range: 6, on: true, shadows: false } } as never,
      lamp('transfo-neon', 'Néon du local transformateur', [1.6, 3, -11], [9, 8], '#fff1d0'),
      piece(structure, 'kit:monitor', 'zia-blue2', 'Écran de Bleu', [3.3, -13.6], { position: [3.3, 0.75, -13.6], size: [1.12, 0.84, 0.32], zia: { tint: 'blue', gaze: true, react: true, who: 'bleu' } }),
      lit('message-blue2', 'ENSUITE : CLERK\nLIGNE ORANGE', [3.3, 0.2, -13.4], 'south', [1.1, 0.26], STEP.clerk),
    );
    // ---- Its look: what a transformer room holds.
    put('kit:transformer', 'transfo-1', 'Transformateur du réseau (en panne)', [-3.3, -12.6], { position: [-3.3, 0.8, -12.6], size: [1.2, 1.6, 0.9] }, 1);
    put('kit:transformer', 'transfo-2', 'Transformateur du réseau (en panne depuis plus longtemps)', [-3.3, -10.9], { position: [-3.3, 0.8, -10.9], size: [1.2, 1.6, 0.9] }, 1);
    for (const [k, z] of [-12.6, -10.9].entries()) put('kit:safety-fence', `grille-transfo-${k + 1}`, 'Grille du transformateur', [-2.55, z], { position: [-2.55, 0.6, z], size: [0.06, 1.2, 1.5] }, 1);
    for (const [k, z] of [-11.6, -11, -10.4].entries()) put('kit:breaker-panel', `coffret-${k + 1}`, 'Coffret électrique', [3.87, z], { position: [3.87, 1.35, z] }, 3);
    put('kit:battery-rack', 'batteries', 'Batteries de secours', [3.65, -9.2], {}, 3);
    put('kit:barrel', 'fut-gazole-1', 'Fût de gazole', [3.6, -12.5]);
    put('kit:jerrycan', 'jerrican', 'Jerrican (vide, évidemment)', [3, -12.55]);
    put('kit:cable-reel', 'touret', 'Touret de câble', [-3.5, -9]);
    put('kit:cable-tray', 'chemin-cables-1', 'Chemin de câbles', [0, -13.6], { position: [0, 2.5, -13.62], size: [7.8, 0.15, 0.5], solid: false });
    put('kit:hanging-cables', 'cables-1', 'Câbles de l’armoire', [-0.9, -13.6], { position: [-1.2, 1.9, -13.7], size: [1, 1.1, 0.3] });
    put('kit:fire-extinguisher', 'extincteur-transfo', 'Extincteur', [1.2, -8.2], { position: [1.2, 0.7, -8.2] }, 2);
    add(
      cladding('transfo-fond', 'Tôle du fond', r, 'north', [-3.92, 3.92], [0, 2.2], ['corrugated', '#7c7460']),
      covering('transfo-tapis', 'Tapis isolant', [-2.1, 0.5], [-13.5, -12.5], ['rubber-floor', '#3f4a46']),
      sign('transfo-danger', 'DANGER · 400 VOLTS\nET UN STAGIAIRE', [-0.9, 2.05, -13.9], 'south', [2, 0.4], { background: YELLOW, color: INK }),
      sign('transfo-regle', 'EN CAS DE DOUTE, COUPER.\nEN CAS D’ERREUR, NIER.', [3.915, 2.1, -9.4], 'west', [2, 0.44], { background: '#8d3b32' }),
      painted('sol-armoire', 'ARMOIRE', [-0.8, -11.9], [1.4, 0.4], STEP.power),
      poster('affiche-transfo', 'agir-controle', [-2.4, 1.6, -8.085], 'north'),
    );
  },
  links: [
    ...cabinet.links,
    { from: 'armoire-on', to: 'secteur', input: 'set' }, { from: 'armoire-coupled', to: 'transfo-neon', input: 'in' },
    { from: 'armoire-running', to: 'groupe-tremble', input: 'start' },
  ],
  reactions: [
    { id: 'transfo-debut', label: 'Local transformateur : ZIA montre l’armoire', group: GROUP, once: true, when: [{ on: 'turns-on', entity: 'zone-transfo' }],
      do: [wait(0.6), zia('Le réseau est en panne. Il reste un groupe diesel. Le schéma est peint sur l’armoire, et les trois règles aussi. L’ordre, c’est à vous de le trouver.', 'neutral')] },
    mistake('erreur-reseau', 'le groupe démarré sans couper le réseau', 'bad-start', 'Deux sources sur la même barre. Le réseau est en panne, mais il pourrait revenir : coupez-le d’abord, avec Q1.'),
    mistake('erreur-couplage', 'couplée sans tension', 'bad-couple', 'Couplé trop tôt. Un diesel se réveille comme tout le monde, lentement. Redémarrez-le et attendez le voyant vert.'),
    mistake('erreur-depart', 'un départ sur la barre morte', 'bad-feeder', 'Un départ sur une barre morte. Il faut d’abord qu’une source l’alimente : c’est le rôle de Q2.'),
    mistake('erreur-retour', 'le réseau remis, groupe en marche', 'bad-mains', 'Vous avez rendu la barre au réseau. Il n’en a rien fait. Coupez Q1, et recommencez au groupe.'),
    { id: 'courant-ok', label: 'Les trois départs enclenchés : Bleu se réveille', group: GROUP, once: true, when: [{ on: 'turns-on', entity: 'secteur' }],
      do: [{ do: 'sound', cue: 'success' }, wait(1), bleu('Qui a rallumé ? Ah. Un remplaçant. Je suis Bleu, la technique. La nuit, il n’y a que moi. Et le bruit.', 'sleepy'), wait(6),
        bleu('Ligne orange, la porte d’à côté. Présentez-vous à CLERK : c’est lui qui tient les conduits.', 'neutral')] },
  ],
  routes: [band('transfo-bande', 'west', [[3.925, 1, -12], [3.925, 1, -8.2]], 'yellow', 0.05, 'hazard')],
} satisfies NiveauPart;

export const engineClip = {
  id: 'groupe-marche', label: 'Groupe diesel en marche', duration: 4, loop: 'loop', end: 'hold', autoplay: false,
  tracks: [{ id: 'tremble', type: 'behaviour', enabled: true, targets: ['armoire-engine', 'armoire-exhaust'], property: 'motion.offset', behaviour: 'shake', params: { amplitude: [0.004, 0.004, 0.004], rate: 18, seed: 3 }, start: 0 }],
};
/** The set, made of a few numbers (ZzFX): a cough, a slow chug, a sigh. */
export const DIESEL_SOUNDS = {
  'son-diesel-depart': { label: 'Groupe diesel · Départ', base: 'lift', recipe: { pitch: 1, gain: 1 }, zzfx: [0.4, 0.05, 48, 0.05, 0.5, 0.4, 4, null, 0.4, null, null, null, 0.11, 1.4] },
  'son-diesel-marche': { label: 'Groupe diesel · Marche', base: 'lift', recipe: { pitch: 1, gain: 1 }, zzfx: [0.26, 0, 52, null, 0.96, 0, 4, null, null, null, null, null, 0.12, 1.2] },
  'son-diesel-arret': { label: 'Groupe diesel · Arrêt', base: 'door-close', recipe: { pitch: 1, gain: 1 }, zzfx: [0.3, 0, 50, 0.01, 0.1, 0.7, 4, null, -0.3, null, null, null, 0.14, 1.2] },
};
