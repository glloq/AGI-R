import { Systems } from '../core/systems';
import { PARTICLE_TEXT } from '../content/particles';
import { PART_MECHANISM } from '../content/parts';
import { roomsInSight, wallsHide } from '../content/room-sight-rule';
import { playsAnimations, robotTakesPhotos } from '../runtime/families';

/**
 * What only some levels draw, loaded on demand (docs/153): the systems of a level that are pictures,
 * as `runtime/families.ts` has those that are logic. The game loads the ones of its visit before the
 * first room (`apps/system-loading.ts`), the Studio and the Lab all of them; a view is built
 * synchronously and finds them there.
 *
 * Adding one: its row here. Under about 3 kB gz, put it in a row that exists instead: a file of its
 * own costs a request to every level that uses it.
 */
export interface Visuals {
  /** Posters, texts, markings, and the pictures shown on screens (lot OPTIM-4). */
  readonly decals: typeof import('./surfaces/decal');
  /** Lines painted on the floor, cables and pipes (docs/54). */
  readonly lines: typeof import('./floor-lines');
  /** The workshop capsule (ADR 0148). */
  readonly capsule: typeof import('./capsule-visual');
  /** What writes the values of the animations on the objects (lot OPTIM-11): with their engine, never without it. */
  readonly animated: typeof import('./animation/binder');
  /** Holes, checkpoints and ends of level painted on the floor (lot OPTIM-11). */
  readonly marks: typeof import('./floor-markers');
  /** Slimes (docs/147). */
  readonly slimes: typeof import('./slime/lot');
  /** The jacks of the platforms that lean (docs/195). */
  readonly jacks: typeof import('./jacks/lot');
  /** The pieces of the production lines (docs/161). */
  readonly parts: typeof import('./parts/lot');
  /** Steam, sparks, drops… of any object (docs/175). */
  readonly particles: typeof import('./particles/room');
  /** Which rooms are in sight, for a large plan (docs/162). */
  readonly sight: typeof import('../content/room-sight');
  /** What a full wall hides is not drawn (docs/141). */
  readonly shade: typeof import('./wall-shade');
  /** Belts that scroll, cones and mounts of cameras, sheets that come out (lot OPTIM-5). */
  readonly machines: typeof import('./machine-visuals');
  /** Screens of the consoles, flat screens and projectors: faces, pictures, scores (lot OPTIM-5). */
  readonly screens: typeof import('./screen-visuals');
  /** R-01's photos and what the projectors throw (lot OPTIM-5). */
  readonly photo: typeof import('./photo-visuals');
  /** What R-01 does of its moods on its two legs (docs/245). */
  readonly standing: typeof import('../runtime/standing-moods');
  /** Lamps that blink and screens that move on the machines of the decor (docs/257). */
  readonly living: typeof import('./living-machines');
  readonly breeze: typeof import('./breeze');
  readonly puddles: typeof import('./puddles');
  readonly doorlight: typeof import('./door-light');
  readonly mist: typeof import('./mist');
  readonly doorspill: typeof import('./door-spill');
  readonly papers: typeof import('./papers');
  readonly scrapes: typeof import('./scrapes');
  readonly fanshades: typeof import('./fan-shades');
  readonly panes: typeof import('./panes');
  readonly liftlights: typeof import('./lift-lights');
  /** The windows of the floor plan, and what they show when nothing is behind (docs/259). */
  readonly windows: typeof import('./windows/lot');
}

export const visuals = new Systems<Visuals>({
  decals: {
    label: 'affiches et marquages',
    load: () => import('./surfaces/decal'),
    needs: ({ text }) => /"type":"decal"|"image"|"type":"selector"[^}]*"face"/.test(text),
  },
  lines: {
    label: 'lignes au sol, câbles et tuyaux',
    optional: true,
    load: () => import('./floor-lines'),
    needs: ({ text }) => /"routes":\[\{/.test(text),
  },
  capsule: {
    label: 'capsule de départ',
    optional: true,
    load: () => import('./capsule-visual'),
    needs: ({ text }) => /"type":"capsule"/.test(text),
  },
  animated: {
    label: 'animation des objets',
    load: () => import('./animation/binder'),
    needs: playsAnimations,
  },
  marks: {
    label: 'trous, points de reprise et fin de niveau au sol',
    load: () => import('./floor-markers'),
    needs: ({ text }) => /"(pit|checkpoint|mark)":true/.test(text),
  },
  slimes: {
    label: 'dessin des slimes',
    optional: true,
    load: () => import('./slime/lot'),
    needs: ({ text }) => /"slime":/.test(text),
  },
  jacks: {
    label: 'dessin des plateformes à vérins',
    load: () => import('./jacks/lot'),
    // A solid an animation leans lays R-01 along it too (docs/224).
    needs: ({ text }) => /"jacks":|"property":"transform\.rotation"/.test(text),
  },
  parts: {
    label: 'dessin des pièces de la chaîne de production',
    optional: true,
    load: () => import('./parts/lot'),
    needs: ({ text }) => PART_MECHANISM.test(text),
  },
  particles: {
    label: 'particules',
    optional: true,
    load: () => import('./particles/room'),
    needs: ({ text }) => PARTICLE_TEXT.test(text),
  },
  sight: {
    label: 'pièces en vue',
    optional: true,
    load: () => import('../content/room-sight'),
    needs: ({ level }) => roomsInSight(level.floorPlan),
  },
  shade: {
    label: 'ce que les murs cachent',
    optional: true,
    load: () => import('./wall-shade'),
    needs: ({ level }) => wallsHide(level.floorPlan),
  },
  machines: {
    label: 'dessin des tapis, caméras et imprimantes',
    load: () => import('./machine-visuals'),
    needs: ({ text }) => /"type":"(conveyor|security-camera|printer)"/.test(text),
  },
  screens: {
    label: 'écrans des terminaux et des IA',
    load: () => import('./screen-visuals'),
    needs: ({ text }) => /"type":"ai-console"|"(zia|screen)":\{/.test(text),
  },
  photo: {
    label: 'photos et projections',
    load: () => import('./photo-visuals'),
    needs: ({ level, text }) => /"type":"photo-projector"|"kind":"photo"/.test(text) || robotTakesPhotos(level),
  },
  standing: {
    label: 'mouvements de R-01 debout',
    optional: true,
    load: () => import('../runtime/standing-moods'),
    needs: ({ text }) => /"robotModes":\{[^}]*"humanoid"/.test(text),
  },
  living: {
    label: 'voyants et écrans des machines du décor',
    optional: true,
    load: () => import('./living-machines'),
    needs: ({ text }) => /"model":"(server-rack|card-rack|tape-drive|ups-unit|control-console|line-console|mimic-board|monitor|robot-controller)"/.test(text),
  },
  breeze: {
    label: 'air des grilles et câbles suspendus',
    optional: true,
    load: () => import('./breeze'),
    needs: ({ text }) => /"model":"(wall-ac|vent-cover|extractor-fan|centrifugal-fan|pedestal-fan|greenhouse-fan|hanging-cables)"/.test(text),
  },
  puddles: {
    label: 'flaques d’eau et d’huile',
    optional: true,
    load: () => import('./puddles'),
    needs: ({ text }) => text.includes('"model":"puddle"'),
  },
  doorlight: {
    label: 'filet de lumière sous les portes',
    optional: true,
    load: () => import('./door-light'),
    needs: ({ text }) => text.includes('"type":"door"') && text.includes('"type":"light"'),
  },
  mist: {
    label: 'brume des pièces',
    optional: true,
    load: () => import('./mist'),
    needs: ({ text }) => text.includes('"mist":'),
  },
  doorspill: {
    label: 'lumière qui passe les portes',
    optional: true,
    load: () => import('./door-spill'),
    needs: ({ text }) => /"doors":\[\{/.test(text) && text.includes('"type":"light"'),
  },
  papers: {
    label: 'papiers qui s’envolent',
    optional: true,
    load: () => import('./papers'),
    needs: ({ text }) => text.includes('"model":"scattered-papers"'),
  },
  scrapes: {
    label: 'éraflures des caisses poussées',
    optional: true,
    load: () => import('./scrapes'),
    needs: ({ text }) => text.includes('"type":"push-block"'),
  },
  fanshades: {
    label: 'ombre des ventilateurs et des grilles',
    optional: true,
    load: () => import('./fan-shades'),
    needs: ({ text }) => /"model":"(fan|greenhouse-fan|pedestal-fan|extractor-fan|vent|vent-cover|cell-bars)"/.test(text),
  },
  panes: {
    label: 'reflets des vitres',
    optional: true,
    load: () => import('./panes'),
    needs: ({ text }) => /"model":"(industrial-window|glass-door|swing-door|trophy-cabinet)"/.test(text),
  },
  liftlights: {
    label: 'lumières des cabines d’ascenseur',
    optional: true,
    load: () => import('./lift-lights'),
    needs: ({ text }) => text.includes('"type":"elevator"') && text.includes('Paroi de la cabine'),
  },
  windows: {
    label: 'fenêtres',
    load: () => import('./windows/lot'),
    needs: ({ text }) => /"window":\{[^}]*"look"/.test(text),
  },
});
