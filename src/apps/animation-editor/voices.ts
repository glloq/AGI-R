import { zPetGestures, type ZPetGesture } from '../../content/z-pet';
import { Z_PET_GESTURES, zPetPhrase } from '../../content/z-pet-gestures';

/** What a Z-PET can say on its own (docs/238 § 8): the words of its voiced gestures. */
export const zPetVoices: readonly (readonly [ZPetGesture, string])[] = zPetGestures.filter(id => zPetPhrase(id)).map(id => [id, Z_PET_GESTURES[id].label] as const);
