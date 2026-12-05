import { PLAN_PRESETS } from '../floor-plan-presets';
import { floorPlanSchema, type Entity, type FloorPlan, type Room } from '../room';
import { board, content, cue, demoRoom, say } from './demo-kit';

/** Height of the mezzanine deck (m): the stairs climb it, the lift serves it. */
export const MEZZANINE = 0.6;

/**
 * Plan of « Hangar »: the Lab's « Hall à piliers » preset. The storeroom is reached through a
 * crawl passage (R-01 only), the office through a passage whose threshold is too high to drive
 * over; a door in the hall's west wall leads nowhere (« condamnée »).
 */
export function hangarPlan(): FloorPlan {
  const preset = PLAN_PRESETS.find(item => item.id === 'hall')!.make();
  return floorPlanSchema.parse({
    ...preset,
    ambience: { level: 0.7, shadows: false },
    rooms: preset.rooms.map(room => room.id === 'reserve' ? { ...room, lights: false } : room),
    doors: [
      ...preset.doors.map(door => door.id === 'porte-reserve' ? { id: door.id, x: door.x, z: door.z, kind: 'crawl' } : door),
      { id: 'porte-quai', x: -6, z: 0, kind: 'door', width: 1.2 },
    ],
  });
}

/** A box given by its corners. */
const box = (id: string, label: string, x: [number, number], y: [number, number], z: [number, number], color: string, extra: Partial<Entity> = {}): Entity => ({
  id, label, position: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]], color, solid: true, ...extra,
} as Entity);

/**
 * Demo 4 · « Hangar » (ADR 0080): heights and modules. The « Module saut » floppy waits on the
 * mezzanine (stairs, or the lift); installed in the AGI-R console, it lets R-01 hop onto the high
 * threshold of the office. The exit there is locked: its switch is in the dark storeroom, reached
 * through a crawl passage. Battens and a camber on the way: each track follows its ground. Covers
 * stairs, mezzanine, lift, crawl passage, rough ground, AGI-R console and capability floppy, jump.
 */
export function hangarRoom(): Room {
  return demoRoom(hangarPlan(), 'demo-hangar', 'Démo 4 · Hangar', {
    spawn: [-2, 0, 2.8],
    settings: {
      capabilities: { lamp: 'start', jump: 'disk', camera: 'off', projector: 'off' },
      idleReactions: { enabled: true, delay: 30 },
      loading: { title: 'Démo 4 · Hangar', mode: 'mix', transmissions: [{ id: 'hangar-1', text: 'Module de saut détecté sur la mezzanine.' }] },
    },
    entities: room => {
      const { entities, add, put } = content(room);
      add(board('panneau-hangar', 'Hangar', [
        'Le module de saut est sur la mezzanine.',
        '[E] devant la console : l’allumer, puis', 'y insérer la disquette. [Espace] : sauter.',
        'Le passage bas mène à la réserve.',
      ], [0, 1.4, 3.895], '-z', 2));
      // Mezzanine (north-west): a deck reached by the stairs (south) or the lift (east), a rail.
      add(box('mezzanine', 'Mezzanine', [-6, -4], [0, MEZZANINE], [-4, -1.8], '#6f8794', { surface: { material: 'tread-plate', tint: '#8a979e' } }));
      add(box('garde-corps', 'Garde-corps', [-4.06, -4], [MEZZANINE, MEZZANINE + 0.3], [-4, -3.4], '#e2b13c', { castShadow: false }));
      put('stairs', 'escalier', 'Escalier de la mezzanine', [-5, -1.2], { position: [-5, MEZZANINE / 2, -1.2], size: [0.8, MEZZANINE, 1.2], slope: '-z' });
      put('lift', 'ascenseur', 'Ascenseur de la mezzanine', [-3.55, -2.6], { mechanism: { type: 'elevator', mode: 'auto', travel: MEZZANINE - 0.06, speed: 0.4, dwell: 2 } });
      put('floppy', 'disquette-saut', 'Disquette « Module saut »', [-5.4, -3.2], {
        position: [-5.4, MEZZANINE + 0.01, -3.2],
        mechanism: { type: 'item', disk: { kind: 'capability', grants: 'jump', label: 'Module saut', text: 'Saut installé ([Espace]).', face: 'happy' } },
      });
      // Hall floor: the console, rough ground, decor.
      put('ai-console', 'console', 'Console AGI-R', [0, -3.7], { mechanism: { accepts: ['disquette-saut'], greeting: 'Hangar R-01' } });
      for (const [i, z] of [0.6, 1, 1.4].entries()) put('bump', `latte-${i + 1}`, 'Latte au sol', [1.6, z]);
      put('bank', 'devers', 'Dévers', [-1, 0], {}, 0);
      put('kit:pallet', 'palette', 'Palette', [3.8, -3.2]);
      put('kit:storage-rack', 'rayonnage', 'Rayonnage', [-2, -3.6]);
      put('kit:barrel', 'fut-1', 'Fût', [4.6, 3.3]);
      put('kit:hand-truck', 'diable', 'Diable', [-4.8, 3.2]);
      // The office threshold: 12 cm, a hop gets onto it.
      put('jump-step', 'seuil', 'Seuil haut (sauter)', [5.6, 2], {}, 1);
      // Storeroom (dark, through the crawl passage): the switch of the exit.
      put('kit:wall-switch', 'interrupteur', 'Interrupteur de la sortie', [9, -3.88], { position: [9, 0.35, -3.88] });
      put('kit:cardboard-box', 'cartons', 'Cartons', [7, -3.5]);
      // Office: the exit.
      put('exit', 'sortie', 'Trappe de sortie', [9, 3], { model: 'exit-hatch', mechanism: { type: 'exit', locked: true } });
      return entities;
    },
    links: [{ from: 'interrupteur', to: 'sortie' }],
    reactions: [
      { id: 'intro', label: 'Accueil', when: [{ on: 'level-starts' }], do: [say('Hangar. Il manque à R-01 un module pour sauter.', 4)] },
      { id: 'module', label: 'Module installé', once: true, when: [{ on: 'turns-on', entity: 'console' }], do: [cue('success'), say('Module saut installé : [Espace] pour sauter.')] },
      { id: 'sortie', label: 'Sortie déverrouillée', once: true, when: [{ on: 'activated', entity: 'interrupteur' }], do: [say('Trappe de sortie déverrouillée, dans le bureau.')] },
    ],
    objectives: {
      order: 'any',
      steps: [
        { id: 'module', label: 'Installer le module de saut', signal: 'console', expected: true },
        { id: 'interrupteur', label: 'Déverrouiller la sortie depuis la réserve', signal: 'interrupteur', expected: true },
      ],
      note: 'Sauter sur le seuil du bureau se vérifie en jouant.',
    },
  });
}
