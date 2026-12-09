import { registerFamily } from './families';
import { Terminals } from './terminals';

/**
 * Every family of mechanisms, registered when this module is imported (lot OP-1): for the unit
 * tests and the benches, which build worlds synchronously. The Studio uses `loadAllFamilies`.
 */
registerFamily('terminals', Terminals);
