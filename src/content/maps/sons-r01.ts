import { content, demoRoom } from '../demos/demo-kit';
import { SOUND_FAMILIES, SOUND_FAMILY_LABELS, type SoundFamily } from '../material-sounds';
import { FLOOR_PRESETS, presetLabel } from '../surface-presets';
import type { Entity, FloorPlanInput, Room } from '../room';

/*
 * « Sons de R-01 » (docs/237): the map greg listens to R-01 in, every floor it can roll on and
 * something to knock into in every material. Ordinary pieces of the palette, nothing special to it.
 *
 *  z 0 ┌ Roulement ─────────────────────────────────┐
 *      │ A  the 13 floors of the plan, side by side ├──┐
 *      │ B  what is laid on a floor (rug, grating…) │  │ duct
 *      │ C  belts, slopes, steps, lift              │  │
 *  z 9 ├ door ──────────────────────────────────────┤  │
 *      │ D  panels of the seven materials           ├──┘
 *      │ E  things to bump into, to push            │
 *      │ F  a crate over seven floors; the drops    │
 *  z 19└────────────────────────────────────────────┘
 */
const WIDTH = 24, SPLIT = 9, DEPTH = 19;
/** Row A: one strip per floor of the list. */
export const STRIP = 1.7;
export const ROW_A = 1.5;
export const stripX = (index: number) => 1.8 + index * STRIP;
/** Row B: what is laid on the floor, in the order it is driven over. */
export const ROW_B = 4;
export const LAID = [
  ['kit:rug', 'Tapis', [1.5, 0.012, 1.2]], ['kit:entrance-mat', 'Tapis d’entrée'], ['kit:floor-grating', 'Caillebotis'], ['kit:drain-grate', 'Grille de caniveau', [1.2, 0.02, 0.5]],
  ['kit:manhole-cover', 'Plaque d’égout'], ['kit:cable-protector', 'Passe-câbles'], ['kit:door-threshold', 'Seuil de porte'], ['plate', 'Plaque au sol'], ['weight-plate', 'Plaque de poids'],
  ['kit:safety-mat', 'Tapis de sécurité'], ['kit:test-track', 'Piste d’essai', [1.4, 0.04, 1]],
] as const satisfies readonly (readonly [choice: string, label: string, size?: readonly [number, number, number]])[];
export const laidX = (index: number) => 2 + index * 2;
/** Row C: the belts, by their design. */
export const ROW_C = 6.8;
export const BELTS = [['', 'Tapis lisse'], ['slats', 'Tapis à lattes'], ['rollers', 'Rouleaux'], ['links', 'Maillons']] as const;
export const beltX = (index: number) => 2 + index * 2.4;

/** A surface of each of the seven materials, for the panels, the floors under the crate and the crates. */
const MATERIAL: Readonly<Record<SoundFamily, string>> = {
  concrete: 'concrete', metal: 'tread-plate', grate: 'grating', tile: 'tiles', wood: 'wood', carpet: 'carpet', rubber: 'rubber-floor',
};
export const ROW_D = SPLIT + 0.6;
export const panelX = (index: number) => 5 + index * 2.6;
/** Row E: what R-01 bumps into. */
export const ROW_E = SPLIT + 3.2;
const BUMPED = [
  ['wardrobe', 'Armoire'], ['server-rack', 'Baie serveur'], ['washing-machine', 'Lave-linge'], ['barrel', 'Fût'], ['filing-cabinet', 'Classeur'], ['sofa', 'Canapé'],
  ['toilet', 'WC'], ['trash-bin', 'Corbeille'], ['fire-extinguisher', 'Extincteur'], ['traffic-cone', 'Cône'], ['cardboard-box', 'Carton'], ['folded-linen', 'Linge plié'],
] as const;
/** Row F: a crate pushed over the seven materials. */
export const ROW_F = SPLIT + 6;
export const lane = { from: 3, step: 1.7 } as const;
/** The drops and the run-up. */
const ROW_G = DEPTH - 1.5;
export const DROP = 0.7;

function plan(): FloorPlanInput {
  const finish = { ceiling: { material: 'plaster' }, walls: { material: 'plaster' }, floor: { material: 'concrete' } } as const;
  const zone = (x: number, z: number, width: number, depth: number, material: string) => ({ x: x - width / 2, z: z - depth / 2, width, depth, finish: { material } });
  return {
    version: 1, height: 3, wall: 0.15, ambience: { level: 1, shadows: false },
    rooms: [
      { id: 'roulement', label: 'Roulement', x: 0, z: 0, width: WIDTH, depth: SPLIT, ...finish,
        floorZones: FLOOR_PRESETS.map(({ material }, index) => zone(stripX(index), ROW_A, STRIP, 1.6, material)) },
      { id: 'chocs', label: 'Chocs', x: 0, z: SPLIT, width: WIDTH, depth: DEPTH - SPLIT, ...finish,
        floorZones: [
          ...SOUND_FAMILIES.map((family, index) => zone(lane.from + index * lane.step, ROW_F - SPLIT, lane.step, 1.4, MATERIAL[family])),
          // Where one lands from the high deck: wood, then metal beside it.
          zone(6.3, ROW_G - SPLIT - 0.45, 1.8, 0.9, MATERIAL.wood), zone(6.3, ROW_G - SPLIT + 0.45, 1.8, 0.9, MATERIAL.metal),
        ] },
    ],
    doors: [{ id: 'passage', x: 1.8, z: SPLIT, kind: 'passage', width: 1.4 }],
    ducts: [{ id: 'conduit', points: [[WIDTH - 0.6, 5], [WIDTH + 1.2, 5], [WIDTH + 1.2, SPLIT + 5], [WIDTH - 0.6, SPLIT + 5]], light: true }],
  };
}

/** A name written flat on the floor or on a wall. */
const sign = (id: string, text: string, position: [number, number, number], facing: '+y' | '+z', width = 1.2): Entity => ({
  id: `nom-${id}`, label: `Nom · ${text}`, position, size: facing === '+y' ? [width, 0.004, 0.2] : [width, 0.2, 0.01], color: '#f4f1e8', solid: false,
  mechanism: { type: 'decal', facing, content: 'text', text, textStyle: { font: 'condensed', bold: true, align: 'center', background: '#22313a' }, frame: 'none', clue: false, reveal: 'always' },
}) as Entity;

export function sonsR01Room(): Room {
  return demoRoom(plan(), 'sons-r01', 'Sons de R-01', {
    spawn: [0.8, 0, ROW_A],
    // Facing the strips.
    spawnHeading: -90,
    settings: { capabilities: { gripper: 'start', lamp: 'start', jump: 'start', boost: 'start' } },
    entities: structure => {
      const { entities, add, put } = content(structure);
      FLOOR_PRESETS.forEach(({ material }, index) => add(sign(`sol-${material}`, presetLabel(material), [stripX(index), 0.9, 0.082], '+z', 1.5)));
      LAID.forEach(([choice, label, size], index) => {
        const id = choice.replace('kit:', '');
        put(choice, `pose-${id}`, label, [laidX(index), ROW_B], size ? { size: [...size], position: [laidX(index), size[1] / 2, ROW_B] } : {});
        add(sign(`pose-${id}`, label, [laidX(index), 0.004, ROW_B - 0.85], '+y', 1.5));
      });
      BELTS.forEach(([look, label], index) => {
        put('floor-belt', `tapis-${look || 'lisse'}`, label, [beltX(index), ROW_C], { mechanism: { speed: 0.3, on: false, ...(look ? { look } : {}) } });
        add(sign(`tapis-${look || 'lisse'}`, label, [beltX(index), 0.004, ROW_C - 0.65], '+y'));
      });
      // Stopped, they are heard under the tracks alone; the switch sets them going, motors and all.
      put('switch', 'marche-tapis', 'Marche des tapis', [0.11, ROW_C], {}, 1);
      add(sign('marche-tapis', 'Marche', [0.6, 0.004, ROW_C - 0.65], '+y', 0.9));
      // A pallet, the lift, then up a wooden slope and down the steps.
      put('kit:pallet', 'palette', 'Palette', [11.7, ROW_C], { size: [1.2, 0.05, 0.8], position: [11.7, 0.025, ROW_C] });
      put('lift', 'ascenseur', 'Ascenseur', [13.6, ROW_C], { mechanism: { travel: 0.5 } });
      put('ramp', 'rampe-bois', 'Rampe en bois', [16.4, ROW_C], { slope: '+x', size: [2.4, 0.5, 1], position: [16.4, 0.25, ROW_C], surface: { material: MATERIAL.wood } });
      put('surfaced-block', 'palier', 'Palier en tôle', [18.3, ROW_C], { size: [1.4, 0.5, 1], position: [18.3, 0.25, ROW_C], surface: { material: MATERIAL.metal } });
      put('stairs', 'marches', 'Marches carrelées', [20, ROW_C], { slope: '-x', size: [2, 0.5, 1], position: [20, 0.25, ROW_C], surface: { material: MATERIAL.tile } });
      add(sign('palette', 'Palette', [11.7, 0.004, ROW_C - 0.65], '+y'), sign('ascenseur', 'Ascenseur', [13.6, 0.004, ROW_C - 0.65], '+y'), sign('rampe', 'Rampe, palier, marches', [18.3, 0.004, ROW_C - 0.75], '+y', 2),
        sign('conduit', 'Conduit', [23, 0.004, 4.4], '+y', 1));

      SOUND_FAMILIES.forEach((family, index) => {
        put('partition', `panneau-${family}`, `Panneau · ${SOUND_FAMILY_LABELS[family]}`, [panelX(index), ROW_D], { size: [1.6, 1.4, 0.12], position: [panelX(index), 0.7, ROW_D], surface: { material: MATERIAL[family] } });
        add(sign(`choc-${family}`, SOUND_FAMILY_LABELS[family], [panelX(index), 1.6, SPLIT + 0.082], '+z', 1.5));
        add(sign(`sol-pousse-${family}`, SOUND_FAMILY_LABELS[family], [lane.from + index * lane.step, 0.004, ROW_F - 0.85], '+y'));
      });
      BUMPED.forEach(([kit, label], index) => { put(`kit:${kit}`, `choc-${kit}`, label, [2.5 + index * 1.75, ROW_E]); });
      put('push-block', 'caisse', 'Caisse à pousser', [1.9, ROW_F]);
      // Crates of other materials, to push against the walls and one another.
      ([['metal', 'Caisse en métal'], ['rubber', 'Caisse en caoutchouc'], ['carpet', 'Caisse en moquette']] as const).forEach(([family, label], index) =>
        put('push-block', `caisse-${family}`, label, [17 + index * 1.6, ROW_F], { surface: { material: MATERIAL[family] } }));
      // A small hop (its knock alone), then a real fall (R-01's own noise with it).
      put('ramp', 'rampe-chute', 'Rampe de la chute', [2.3, ROW_G], { slope: '+x', size: [3, DROP, 1.4], position: [2.3, DROP / 2, ROW_G] });
      put('surfaced-block', 'plateforme-chute', 'Plateforme · vraie chute', [4.6, ROW_G], { size: [1.6, DROP, 1.4], position: [4.6, DROP / 2, ROW_G], surface: { material: MATERIAL.concrete } });
      put('jump-step', 'marche', 'Marche · petit saut', [8.8, ROW_G], { size: [1, 0.12, 1.4], position: [8.8, 0.06, ROW_G] });
      // A clear run for the boost, a steel panel at its end.
      put('partition', 'panneau-elan', 'Panneau · choc à pleine vitesse', [23.3, ROW_G], { size: [0.12, 1.2, 1.6], position: [23.3, 0.6, ROW_G], surface: { material: MATERIAL.metal } });
      add(sign('chute', 'Vraie chute', [4.6, 0.004, ROW_G - 0.85], '+y'), sign('elan', 'Élan au boost (Maj)', [15, 0.004, ROW_G - 0.6], '+y', 2.4));
      return entities;
    },
    links: BELTS.map(([look]) => ({ from: 'marche-tapis', to: `tapis-${look || 'lisse'}` })),
  });
}
