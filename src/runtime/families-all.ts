import { registerFamily } from './families';
import { Terminals } from './terminals';
import { PushBlocks } from './push-blocks';
import { AnimationEngine } from './animation/engine';
import { PartFlow } from './part-flow';
import { Slimes } from './slimes';
import * as PhotoKit from './photo-kit';

/**
 * Every family of mechanisms, registered when this module is imported (lot OP-1): for the unit
 * tests and the benches, which build worlds synchronously. The Studio uses `loadAllFamilies`.
 */
registerFamily('terminals', Terminals);
registerFamily('blocks', PushBlocks);
registerFamily('animation', AnimationEngine);
registerFamily('photo', PhotoKit);
registerFamily('slimes', Slimes);
registerFamily('parts', PartFlow);
