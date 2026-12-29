// Complexe, ZIA's storey (over the hall): her screen, Bleu's and her speaker, the exit
// terminal. Its platforms and the screens of the three other AIs, taken out by greg (docs/178), are in
// tests/fixtures/maps/complexe-valides/ (41-plateformes-etage, 94-distribution).
import { board, piece } from '../../../demos/demo-kit';
import { COMPLEXE_CODE, HEIGHT, UP, UPSTAIRS_HEIGHT, on, up, type ComplexePart } from '../commun';

export default {
  entities: ({ structure, add }) => {
    // Storey 1, ZIA's room: her face on her desk (her digital eyes, IA-4), Bleu's on the big screen, her speaker.
    add(up(piece(structure, 'kit:desk', 'zia-bureau', 'Bureau', [6, 0.5])));
    add(up(piece(structure, 'zia:monitor', 'zia-ecran-vert', 'Écran de ZIA (vert)', [6, 0.5], { zia: { tint: 'green', gaze: true, react: true, eyes: 'digital' } }), 0.75));
    add(up(piece(structure, 'zia:video-conference-screen', 'zia-ecran-bleu', 'Grand écran de Bleu', [8, 0.15], { zia: { tint: 'blue', gaze: true, react: true, who: 'bleu' } }), 0.9));
    // E on her speaker: she speaks, and the network is cut for a while (Z-3, Z-4).
    add(up(piece(structure, 'speaker', 'zia-haut-parleur', 'Haut-parleur de ZIA', [4.6, 0.18], {
      position: [4.6, 0.8, 0.18], soundReach: 9,
      mechanism: { type: 'speaker', message: 'Ici ZIA. Le conduit à l’est descend dans la pièce sombre.', tones: '', seconds: 4 },
    })));
    // The hum of her machines (SO-7): an ambience speaker every 10 s, heard within 9 m.
    add(up(piece(structure, 'speaker', 'zia-ventilation', 'Ventilation de l’étage', [8.82, 5], {
      position: [8.82, 2.2, 5], soundPurpose: 'ambience', soundDecor: true, soundReach: 9,
      // And its breath in between (SO-U6): a continuous hiss within the same 9 m, muffled below.
      // A sound point: nothing to see, the hum comes out of the wall (backstage, not solid).
      soundLoop: { kind: 'ventilation', gain: 0.8 }, backstage: true, solid: false,
      mechanism: { type: 'speaker', message: 'Ventilation de l’étage.', tones: '1212', seconds: 2 },
    }, 3)));
    // The way out: the terminal wants the code of the dark room, then driving over the
    // invisible point beside it ends the level (FIN-1).
    add(up(piece(structure, 'terminal', 'terminal', 'Terminal de sortie', [8.4, 3.4], {
      mechanism: { type: 'terminal', prompt: 'Code de sortie ?', answers: [COMPLEXE_CODE], hint: 'La pièce sombre : allumez la lampe et regardez le sol.' },
    }, 3)));
    add(up(piece(structure, 'exit', 'sortie', 'Fin du niveau', [7.4, 2.6], { mechanism: { type: 'exit', locked: true } })));
    add(up(board('panneau-zia', 'Étage de ZIA', ['ZIA parle par le haut-parleur.', '[E] dessus : coupure réseau.', 'Questions : au téléphone [C].', 'Grand écran : Bleu.', 'Le conduit à l’est : la chute', 'vers la pièce sombre.'], [1.78, 2.62, 6.92], '-z', 1.6)));
  },
  links: [{ from: 'terminal', to: 'sortie', input: 'in' }],
  reactions: [
    { id: 'ambiance-zia', label: 'Ambiance · Ventilation de l’étage', group: 'Ambiances du Plan sonore', rerun: 'ignore',
      when: [{ on: 'level-starts' }, { on: 'every', seconds: 10 }], do: [{ do: 'pulse', entity: 'zia-ventilation', input: 'in' }] },
  ],
  routes: [
    // Upstairs (TR-10, TR-7b): a cable tray across the ceiling, a floor protector, a hazard band.
    { id: 'chemin-cables', profile: 'cable', look: 'tray', color: 'grey', radius: 0.025, sag: 0, points: [on.ceiling(0.4, 3.5, 0.025, UP + UPSTAIRS_HEIGHT - HEIGHT), on.ceiling(8.6, 3.5, 0.025, UP + UPSTAIRS_HEIGHT - HEIGHT)] },
    { id: 'passe-cable', profile: 'cable', look: 'protector', color: 'yellow', radius: 0.015, sag: 0, points: [on.floor(5, 0.2, 0.015, UP), on.floor(5, 2.2, 0.015, UP)] },
    { id: 'bande-danger', profile: 'barrier', kind: 'paint', style: 'hazard', color: 'yellow', radius: 0.05, height: 0.03, solid: false, points: [on.south(1.95, UP + 0.4, 7, 0), on.south(3.6, UP + 0.4, 7, 0)] },
  ],
} satisfies ComplexePart;
