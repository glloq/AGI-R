import { roomSchema } from '../room-migrations';
import { CAPSULE_BATTERY } from '../capsule';
import type { FloorPlanInput, Room } from '../room';
import type { RouteData } from '../room';
import type { ZiaKeywords } from '../zia-keywords';
import { withSolidBodies } from '../tube-solid';
import { content, demoRoom } from '../demos/demo-kit';
import { COMPLEXE_CODE, complexePlan, type ComplexePart } from './complexe/commun';

export { COMPLEXE_CODE, complexePlan };

/**
 * « Complexe », the crash test map of the Lab, light version (lot CX-1, greg 2026-12-12: « une map
 * plus légère, repartir de zéro »). The former nine-room map lives on, frozen, for the tests of
 * the mechanisms it alone shows: tests/fixtures/maps/complexe-v1.ts.
 *
 *  Ground storey (2,8 m)                    Storey 1 (4,5 m), « Étage de ZIA », over the hall
 *     z 0 ┌───────────────┬──────┐            ┌───────────────┐
 *         │cage ▓▓▓  jeux │Rouge │ red         │cage ▓▓▓  ZIA  │ ZIA's screen and speaker,
 *         │               ├──────┤             │               │ Bleu's big screen,
 *         │▣ capsule      │Sombre│ dark        │      terminal ═══ chute duct over the dark room
 *     z 7 └───────────────┴──────┘            └───────────────┘
 *       x 0               9      13
 *
 * R-01 starts in its capsule open only at the front (the robot view held, a boot of its eyes),
 * drives out and raises its head. Two doors of the hall open by hand: E on the button beside each.
 * The red room: what it held is validated. The dark room: lamp on (F), the code on the floor.
 * Up the tank's stairwell (switchbacks on belts): the terminal wants the code, the hatch opens.
 *
 * What greg has validated leaves the map (docs/178): it only holds what is still his to judge.
 * The newest things to try are on the ground floor, near the capsule.
 *
 * The map is assembled from its parts (docs/90 CF-3): the plan in complexe/commun.ts, one file per
 * room or novelty in complexe/parties/, taken in the order of their names. A thread that shows a new
 * mechanism adds its own part (or changes the part of its room); this file only keeps what the whole
 * level shares (start, battery, settings, objectives, statistics).
 */
const PARTS: ComplexePart[] = Object.entries(import.meta.glob<ComplexePart>('./complexe/parties/*.ts', { eager: true, import: 'default' }))
  .sort(([a], [b]) => a.localeCompare(b)).map(([, part]) => part);

export const complexeRoom = (): Room => complexeOf(complexePlan(), 'carte-complexe');

/** The level on a plan, with `more` parts after its own: the tests put back what left the map (docs/178). */
export function complexeOf(plan: FloorPlanInput, id: string, more: readonly ComplexePart[] = []): Room {
  const parts = [...PARTS, ...more];
  const built = demoRoom(plan, id, 'Complexe', {
    // In front of the capsule's exit (« Directement en mode robot » puts R-01 here).
    spawn: [1.7, 0, 4],
    // A battery for the HUD and the capsule's recharge (HJ-1, HJ-2, CA-2): ample for the whole tour.
    battery: { ...CAPSULE_BATTERY },
    settings: {
      // boost (lot ROBOT): in the bar, so that a phone has its button too. The laser left with its target (docs/178).
      capabilities: { lamp: 'start', jump: 'start', boost: 'start', camera: 'off', projector: 'off', gripper: 'start', laser: 'off' },
      robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: 'tall' },
      // MAINS-7 (greg 2026-12-24): hands that hold something work no control: put it down first (G), or the head presses.
      hands: { busy: true },
      idleReactions: { enabled: true, delay: 30 },
      // COMPLEXE-5 (greg 2026-12-24, docs/178): ZIA speaks by the speakers of the rooms; her questions stay on the phone.
      voices: { zia: { speaker: true } },
      // VOIX-2 (docs/112): the level's lexicon, shown in « Prononciation du niveau » of the ZIA tab (sounds between bars).
      lexicon: [{ word: 'Hmm', say: '/m m m/' }],
      loading: { title: 'Complexe', mode: 'mix', transmissions: [{ id: 'complexe-1', text: 'Station technique : alimentation partielle, éclairage de secours.' }] },
      // Atelier Sons (SO-7): one variant of the level, on the push of a crate (each variant weighs
      // in the « PC modeste » budget of audio settings: two put the level at 90 %).
      soundLibrary: {
        'son-carton': { label: 'Carton poussé', base: 'thud', recipe: { pitch: 0.7, gain: 0.8 } },
        // Audio v2 (A5): the tank's stairwell belts are machines in three phases (« Son de machine »,
        // family Convoyeur): they start as R-01 comes near, hum while running, stop behind it (parties/85-sons).
        'son-tapis-depart': { label: 'Tapis de la cage · Démarrage', base: 'door-open', recipe: { pitch: 1, gain: 1 }, zzfx: [0.3, 0, 65, 0.25, 0.2, 0.15, 4, null, null, null, null, null, null, 1, null, null, null, null, null, null, -455] },
        'son-tapis-marche': { label: 'Tapis de la cage · Marche', base: 'lift', recipe: { pitch: 1, gain: 1 }, zzfx: [0.28, 0, 65.08, null, 1.091, 0, 4, null, null, null, null, null, 0.3636, 1, null, null, null, null, null, 0.12, -455] },
        'son-tapis-arret': { label: 'Tapis de la cage · Arrêt', base: 'door-close', recipe: { pitch: 1, gain: 1 }, zzfx: [0.28, 0, 65, 0.005, 0.05, 0.5, 4, null, -0.2, null, null, null, null, 1, null, null, null, null, null, null, -455] },
        // Composed on the timeline (« Composer un son »): the red button's double click and its relay.
        'son-bouton-relais': { label: 'Bouton rouge · Relais', base: 'click', recipe: { pitch: 1, gain: 1 }, parts: [{ ref: 'click', repeat: 2, every: 0.07 }, { ref: 'thud', delay: 0.16, gain: 0.6, pitch: 1.6 }] },
      },
      actionSounds: { push: 'son-carton' },
    },
    entities: structure => {
      const kit = content(structure);
      for (const part of parts) part.entities?.({ ...kit, structure });
      return kit.entities;
    },
    links: parts.flatMap(part => part.links ?? []),
    // Lot ALL-IA: the words of every AI, from every part that gives some.
    ziaKeywords: ziaKeywordsOf(parts.map(part => part.ziaKeywords)),
    // Lot DG-1 (docs/98): the dialogues of the AIs, started by the reactions.
    dialogues: parts.flatMap(part => part.dialogues ?? []),
    // Z-12: a varied end-of-level table for testing (every counter is recorded by default).
    stats: { show: ['time', 'tries', 'distance', 'jumps', 'drops', 'high-drops', 'drop-max', 'bumps', 'pit-falls', 'battery-used', 'pickups', 'rooms', 'zia-answers'] },
    memories: parts.flatMap(part => part.memories ?? []),
    objectGroups: parts.flatMap(part => part.objectGroups ?? []),
    reactions: parts.flatMap(part => part.reactions ?? []),
    ...(parts.some(part => part.animations) ? { animations: { clips: parts.flatMap(part => part.animations?.clips ?? []), ...(parts.some(part => part.animations?.gestures) ? { gestures: parts.flatMap(part => part.animations?.gestures ?? []) } : {}) } } : {}),
    objectives: {
      order: 'any',
      steps: [
        { id: 'rouge', label: 'Ouvrir la salle rouge', signal: 'bouton-rouge', expected: true },
        { id: 'sombre', label: 'Ouvrir la pièce sombre', signal: 'bouton-sombre', expected: true },
        { id: 'code', label: 'Taper le code de la pièce sombre', signal: 'terminal', expected: true },
      ],
    },
    // Floor lines, cables, pipes and painted traces of every part (« Tracés »), with their solid bodies.
    routes: withSolidBodies({ routes: parts.flatMap(part => part.routes ?? []) as RouteData[] }).routes,
  });
  return roomSchema.parse(parts.reduce((room, part) => part.finish?.(room) ?? room, built));
}

/** Lot ALL-IA: the keywords of the parts, in one list (the first fallback of ZIA wins). */
function ziaKeywordsOf(parts: readonly (ZiaKeywords | undefined)[]): ZiaKeywords | undefined {
  const given = parts.filter((item): item is ZiaKeywords => item !== undefined);
  if (!given.length) return undefined;
  const families = given.flatMap(item => item.families ?? []);
  const fallback = given.find(item => item.fallback !== undefined)?.fallback;
  const fallbacks = Object.assign({}, ...given.map(item => item.fallbacks ?? {})) as NonNullable<ZiaKeywords['fallbacks']>;
  const talk = Object.assign({}, ...given.map(item => item.talk ?? {})) as NonNullable<ZiaKeywords['talk']>;
  return {
    entries: given.flatMap(item => item.entries),
    ...(Object.keys(talk).length ? { talk } : {}),
    ...(families.length ? { families } : {}),
    ...(fallback !== undefined ? { fallback } : {}),
    ...(Object.keys(fallbacks).length ? { fallbacks } : {}),
  };
}
