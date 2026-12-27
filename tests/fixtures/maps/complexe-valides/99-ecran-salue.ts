// Complexe, a screen that greets R-01 (lot ZIA-NOEUDS-8, docs/108 § 5): Gris's screen at ZIA's
// floor says hello once when the robot comes near, through an ordinary presence zone and a
// reaction of the « ZIA » group, as the switch of Construire lays them (content/screen-greet.ts).
import { withScreenGreeting } from '../../../../src/content/screen-greet';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export default {
  finish: room => withScreenGreeting(room, 'ia-ecran-chat-gris', true) ?? room,
} satisfies ComplexePart;
