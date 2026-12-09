import { ROOM_THEMES, type RoomTheme } from '../../../../src/content/floor-plan';
import type { Entity, FloorPlanInput, Room } from '../../../../src/content/room';
import { board, cue, demoRoom, piece, say, turnOn } from '../../../../src/content/demos/demo-kit';

const themed = (id: string, label: string, [x, z, width, depth]: [number, number, number, number], theme: RoomTheme, lights = true) =>
  ({ id, label, x, z, width, depth, theme, lights, floor: ROOM_THEMES[theme].floor, ceiling: ROOM_THEMES[theme].ceiling, walls: ROOM_THEMES[theme].walls });

/** Code painted on the floor of the dark storeroom, read with the robot's lamp. */
export const REVEIL_CODE = '307';

/**
 * Plan of « Réveil » : the workshop where R-01 wakes up (west), the dark storeroom (centre) and the
 * exit lobby (east). The storeroom and lobby doors open on a signal (reactions); a third door, on
 * the workshop's outer wall, leads nowhere and stays shut (« condamnée »).
 */
export const reveilPlan = (): FloorPlanInput => ({
  version: 1, height: 2.6, wall: 0.15,
  ambience: { level: 0.55, shadows: false },
  rooms: [
    themed('atelier', 'Atelier', [-5, -2.5, 6, 5], 'technical'),
    themed('reserve', 'Réserve', [1, -2.5, 4, 5], 'storage', false),
    themed('sortie', 'Sas de sortie', [5, -1.5, 3, 3], 'corridor'),
  ],
  doors: [
    { id: 'porte-reserve', x: 1, z: 0, kind: 'door', auto: false },
    { id: 'porte-sortie', x: 5, z: 0, kind: 'sliding', width: 1.2, auto: false },
    { id: 'porte-condamnee', x: -5, z: 0.6, kind: 'door' },
  ],
});

/**
 * Demo 1 · « Réveil » (ADR 0080): the first steps of R-01. Press the workshop switch (E): a
 * reaction opens the storeroom. Push the crate onto the weight plate: the lobby opens. The storeroom
 * is dark: the lamp (F or right click) shows the code painted on its floor, typed at the lobby
 * terminal to unlock the exit hatch. Covers interact, doors on a signal, push block and weight,
 * robot lamp and hidden marking, terminal, exit, reactions and memories, level settings.
 */
export function reveilRoom(): Room {
  return demoRoom(reveilPlan(), 'demo-reveil', 'Démo 1 · Réveil', {
    spawn: [-3.4, 0, 1],
    settings: {
      capabilities: { lamp: 'start', jump: 'off', camera: 'off', projector: 'off', gripper: 'off' },
      idleReactions: { enabled: true, delay: 25 },
      loading: { title: 'Démo 1 · Réveil', mode: 'mix', transmissions: [{ id: 'reveil-1', text: 'Unité R-01 : démarrage après une longue veille.' }] },
    },
    entities: room => [
      // Workshop: where R-01 wakes up, the controls board, the switch.
      piece(room, 'kit:wake-pod', 'capsule', 'Capsule de réveil', [-4.4, 1.7]),
      piece(room, 'kit:diagnostic-station', 'diagnostic', 'Poste de diagnostic', [-4.4, -1.95]),
      piece(room, 'kit:workbench', 'etabli', 'Établi', [0.2, -2.1]),
      piece(room, 'kit:toolbox', 'caisse-outils', 'Caisse à outils', [-0.6, 2.2]),
      piece(room, 'kit:robot-parts-bin', 'bac-pieces', 'Bac de pièces', [0.4, 2.1]),
      board('panneau-commandes', 'Commandes de R-01', [
        '[Z][Q][S][D] ou flèches : conduire',
        'Glisser la souris : caméra · molette : distance',
        '[E] agir sur ce qui est devant',
        '[F] ou clic droit : lampe',
      ], [-2.6, 1.3, -2.42], '+z', 1.8),
      piece(room, 'kit:wall-switch', 'interrupteur', 'Interrupteur de la réserve', [-1.2, -2.405], { position: [-1.2, 0.35, -2.405] }),
      board('panneau-reserve', 'Réserve', ['[E] devant l’interrupteur :', 'la porte de la réserve s’ouvre.'], [-1.2, 1.2, -2.42], '+z', 1.1),
      // Storeroom (dark): the crate, its plate, the code on the floor.
      piece(room, 'push-block', 'caisse', 'Caisse à pousser', [3, -0.2]),
      piece(room, 'weight-plate', 'plaque', 'Plaque de poids', [3, -1.45]),
      piece(room, 'kit:shelf', 'etagere', 'Étagère', [4.6, 1.2], {}, 3),
      piece(room, 'kit:stacked-boxes', 'cartons', 'Cartons empilés', [1.6, 2]),
      board('panneau-caisse', 'Caisse', ['Poussez la caisse sur la plaque :', '[E] contre la caisse, ou foncez dedans.'], [2, 1.2, -2.42], '+z', 1.3),
      { id: 'code-sol', label: 'Code peint au sol', position: [1.7, 0.002, -1.3], size: [0.5, 0.01, 0.3], color: '#f4f1e8', solid: false,
        mechanism: { type: 'decal', facing: '+y', content: 'text', text: REVEIL_CODE, clue: true, reveal: 'robot-lamp', frame: 'none' } } as Entity,
      // Exit lobby: terminal and hatch.
      piece(room, 'terminal', 'terminal', 'Terminal du sas', [6.5, -1.15], {
        mechanism: { type: 'terminal', prompt: 'Code de la trappe ?', answers: [REVEIL_CODE], hint: 'La réserve est sombre : allumez la lampe et regardez le sol.' },
      }),
      piece(room, 'exit', 'sortie', 'Trappe de sortie', [7.2, 0.6], { model: 'exit-hatch', mechanism: { type: 'exit', locked: true } }),
    ],
    links: [{ from: 'terminal', to: 'sortie', input: 'in' }],
    memories: [{ id: 'sas-ouvert', label: 'Sas ouvert', kind: 'flag' }],
    reactions: [
      { id: 'intro', label: 'Accueil', when: [{ on: 'level-starts' }], do: [say('R-01 se réveille. Trouvez la sortie : [E] agit sur ce qui est devant vous.', 5)] },
      { id: 'ouvrir-reserve', label: 'Ouvrir la réserve', group: 'Portes', once: true, when: [{ on: 'activated', entity: 'interrupteur' }],
        do: [turnOn('plan-door-porte-reserve'), say('La réserve s’ouvre. Il y fait sombre : [F] allume la lampe.')] },
      { id: 'ouvrir-sas', label: 'Ouvrir le sas', group: 'Portes', once: true, when: [{ on: 'turns-on', entity: 'plaque' }],
        do: [turnOn('plan-door-porte-sortie'), { do: 'set-memory', memory: 'sas-ouvert', value: true }, cue('success'), say('La caisse pèse assez : le sas de sortie s’ouvre.')] },
      { id: 'code-juste', label: 'Code accepté', group: 'Sortie', once: true, when: [{ on: 'turns-on', entity: 'terminal' }],
        do: [say('Trappe déverrouillée : [E] devant elle pour sortir.')] },
    ],
    objectives: {
      order: 'sequence',
      steps: [
        { id: 'reserve', label: 'Ouvrir la réserve', signal: 'interrupteur', expected: true },
        { id: 'poids', label: 'Poser la caisse sur la plaque', signal: 'plaque', expected: true },
        { id: 'sas', label: 'Ouvrir le sas', signal: 'sas-ouvert', expected: true },
        { id: 'code', label: 'Taper le code de la réserve', signal: 'terminal', expected: true },
      ],
      note: 'La porte ouest de l’atelier reste fermée : elle ne mène nulle part.',
    },
  });
}
