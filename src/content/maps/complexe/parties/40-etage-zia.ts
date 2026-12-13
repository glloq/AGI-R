// Complexe, ZIA's storey (over the hall): her screens and speakers, the exit terminal, jumps, a moving platform, traps, a springboard.
import { board, piece } from '../../../demos/demo-kit';
import { COMPLEXE_CODE, HEIGHT, UP, UPSTAIRS_HEIGHT, on, platform, up, type ComplexePart } from '../commun';
import type { Entity } from '../../../room';

export default {
  entities: ({ structure, add }) => {
    // Storey 1, ZIA's room: her face on three screens in her three tints (Z-2), her speaker.
    add(up(piece(structure, 'kit:desk', 'zia-bureau', 'Bureau', [6, 0.5])));
    add(up(piece(structure, 'zia:monitor', 'zia-ecran-vert', 'Écran de ZIA (vert)', [6, 0.5]), 0.75));
    add(up(piece(structure, 'zia:video-conference-screen', 'zia-ecran-bleu', 'Grand écran de ZIA (bleu)', [8, 0.15], { zia: { tint: 'blue', gaze: true, react: true } }), 0.9));
    // Lot EC-1: the amber screen plays a short video (three images in turn, 2 s each) until ZIA comes on it.
    add(up(piece(structure, 'zia:tv-stand', 'zia-ecran-ambre', 'Écran sur pied (petite vidéo)', [8.6, 2.2], {
      zia: { tint: 'amber', gaze: true, react: true }, screen: { show: 'slides', images: ['blueprint', 'machine-photo', 'robot-poster'], seconds: 2 },
    }, 3)));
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
    // The way out: the terminal wants the code of the dark room, then the hatch opens.
    add(up(piece(structure, 'terminal', 'terminal', 'Terminal de sortie', [8.4, 3.4], {
      mechanism: { type: 'terminal', prompt: 'Code de sortie ?', answers: [COMPLEXE_CODE], hint: 'La pièce sombre : allumez la lampe et regardez le sol.' },
    }, 3)));
    add(up(piece(structure, 'exit', 'sortie', 'Trappe de sortie', [7.4, 2.6], { model: 'exit-hatch', mechanism: { type: 'exit', locked: true } })));
    // Jumps (P-1, P-0): a step (small hop), a crate (charged jump), a landing (at the limit).
    for (const [id, label, x, h, style, edge] of [['saut-marche', 'Marche (12 cm)', 4.4, 0.12, 0, 0], ['saut-caisse', 'Caisse (30 cm)', 5.3, 0.3, 3, 0], ['saut-palier', 'Palier (48 cm)', 6.3, 0.48, 4, 2]] as const) {
      // PF-1 (docs/92): the landing on steel legs, blue; R-01 (38 cm) drives under its deck (42 cm).
      add(platform(id, label, [x, 2.9], { w: 0.6, d: 0.6, h, style, edge, ...(id === 'saut-palier' ? { mount: 2, tint: 2 } : {}) }));
    }
    // A moving platform (P-2, P-2b): R-01 drives on, it leaves to the east, then rises 30 cm northwards.
    add(platform('zia-plateforme-mobile', 'Plateforme mobile', [0.9, 3], { w: 0.8, d: 0.8, h: 0.07, style: 4, edge: 2 },
      { route: { points: [[2.6, 0, 0], [2.6, 0.3, -0.6]], mode: 'auto', speed: 0.5, dwell: 2, legs: [{ wait: 1 }, { speed: 0.3 }] } } as Partial<Entity>));
    const cone = piece(structure, 'kit:traffic-cone', 'zia-plateforme-cone', 'Cône sur la plateforme', [1.15, 2.75], { solid: false, parent: 'zia-plateforme-mobile' });
    add(up({ ...cone, position: [cone.position[0], 0.07 + cone.size[1] / 2, cone.position[2]], size: [0.18, cone.size[1], 0.18] }));
    // Traps (P-3, P-3b): a hole into the dark in the south-west corner, three tiles over it, a
    // checkpoint north of it, the switch of two of the tiles.
    add(up(piece(structure, 'pit', 'zia-trou-noir', 'Trou noir', [1.4, 5.6], { size: [1.4, 0.1, 2.3] })));
    add(up(piece(structure, 'checkpoint', 'zia-reprise', 'Point de reprise', [1.4, 3.9])));
    for (const [id, label, z, trap] of [
      ['zia-piege-effondre', 'Dalle qui s’effondre', 4.8, { kind: 'collapse', after: 1, back: 4 }],
      ['zia-piege-signal', 'Dalle sur interrupteur', 5.6, { kind: 'signal', after: 1, back: 4, on: 'zia-interrupteur-piege' }],
      ['zia-piege-apparait', 'Dalle qui apparaît', 6.4, { kind: 'appear', after: 1, back: 4, on: 'zia-interrupteur-piege' }],
    ] as const) add(platform(id, label, [1.4, z], { w: 0.6, d: 0.6, h: 0.07, style: 1, edge: 2 }, { trap } as Partial<Entity>));
    add(up(piece(structure, 'switch', 'zia-interrupteur-piege', 'Interrupteur de la dalle', [2.7, 4])));
    // A springboard (P-4): R-01 driving on is thrown 1 m up.
    add(platform('zia-tremplin', 'Tremplin', [4.4, 5.6], { w: 0.7, d: 0.7, h: 0.07, style: 4, edge: 2 }, { spring: { height: 1 } } as Partial<Entity>));
    add(up(board('panneau-zia', 'Étage de ZIA', ['Haut-parleur [E] : coupure réseau.', 'Trois blocs : sautez, [Espace]', 'tenu pour un saut chargé.', 'Au sud-ouest : dalles piégées.', 'Le conduit à l’est : la chute', 'vers la pièce sombre.'], [4.5, 1.3, 6.92], '-z', 1.6)));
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
    { id: 'bande-danger', profile: 'barrier', kind: 'paint', style: 'hazard', color: 'yellow', radius: 0.05, height: 0.03, solid: false, points: [on.south(0.4, UP + 0.4, 7, 0), on.south(2.6, UP + 0.4, 7, 0)] },
  ],
} satisfies ComplexePart;
