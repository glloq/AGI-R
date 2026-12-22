import { GAGS } from './impacts';
import type { CueSettings } from './sound-player';

/** R-01 staggering, dizzy from turning round (RIG-16): the birds of the bonk alone, twice round the head. */
export function dizzySettings(): CueSettings {
  const birds = GAGS[2]!.layers.slice(1);
  return { pitch: 1, gain: 0.8, layers: [...birds, ...birds.map(layer => ({ ...layer, delay: (layer.delay ?? 0) + 0.5 }))], vary: { pitch: 2, gain: 1.5 } };
}
