import type { KitAssetId } from './asset-kit';

/**
 * What the kit's movable objects weigh (kg), when their size says it badly (docs/193): dense tools,
 * empty cases. Those of `push-presets.ts` have their mass there, the others get it from their size.
 */
export const MASS_OF: Readonly<Partial<Record<KitAssetId, number>>> = {
  'gift-box': 2, 'letter-block': 8, 'balloon-bunch': 1, 'gym-bench': 15,
  hammer: 0.6, toolbox: 6, thermos: 0.8, 'cardboard-box': 3, 'stacked-boxes': 15, 'cargo-crate': 20,
  barrel: 18, 'cable-reel': 20, jerrycan: 8, 'gas-bottle': 12, 'trash-bin': 2, 'mop-bucket': 4, 'parts-bin': 5, 'battery-pack': 5, 'spare-track': 3,
  'office-chair': 12, armchair: 22, sofa: 40, 'coffee-table': 12, table: 22, desk: 35, 'stacked-chairs': 18, nightstand: 9, 'coat-rack': 6, 'camp-bed': 7,
  plant: 10, 'plant-snake': 7, 'plant-cactus': 7, 'cleaning-cart': 20, wheelchair: 16, stretcher: 35, 'treatment-cart': 22, 'archive-cart': 25, 'laundry-cart': 14,
  'oxygen-cylinder': 18, 'nitrogen-dewar': 25, compressor: 30, wheelbarrow: 14, 'harvest-cart': 22, 'plant-trolley': 35, 'tray-return': 30, 'old-robot': 25, 'wreck-headless': 25, 'wreck-tipped': 25, 'wreck-crushed': 25, 'wreck-overturned': 25, 'wreck-burnt': 25, 'wreck-rusted': 25, 'wreck-opened': 25, 'wreck-side-hit': 25, 'wreck-front-hit': 25, 'wreck-chassis': 9, 'robot-head': 1.5, 'wreck-arm': 1, 'wreck-battery': 0.5, agv: 40,
  typewriter: 6, boombox: 3, microwave: 11, printer: 9, 'coffee-machine': 4, monitor: 4, microscope: 4, 'bench-vise': 9, backpack: 3, 'desk-globe': 1.5,
  crutches: 1.5, 'book-stack': 5, 'file-stack': 4, 'watering-can': 1.5, 'cable-coil': 3, 'site-barrier': 12, 'chain-posts': 12, 'camera-bracket': 1,
  'iv-stand': 5, flipchart: 8, lectern: 20, 'folding-screen': 12, 'ironing-board': 6, 'drying-rack': 5, 'clothes-rail': 10, pallet: 20, 'filing-cabinet': 30,
};
