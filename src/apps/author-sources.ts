import type { ModelReader } from './active-models';
import type { AuthorSources } from './player';
import { followActiveKit } from './active-kit';

/**
 * Models imported in this browser (Studio, Lab, room test): loaded on demand, never by the game
 * (ADR 0101 DP6), which reads only its package.
 */
export const readAuthorModel: ModelReader = async id => (await import('../loading/model-store')).readModel(id);

/** What the Lab's Player follows from the author's browser: active kit pack and imported models. */
export const authorSources: AuthorSources = { followKit: followActiveKit, readModel: readAuthorModel };
