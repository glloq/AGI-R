import { inRoom, roomTint } from '../content/room-rects';
import type { Room } from '../content/room';
import { reducedAnimations } from './layout';

/**
 * From one level to the next (GRAPHISME-15, docs/257): the picture goes out in the colour of the
 * place R-01 leaves, before the Neural Boot, and comes back from that of the place it enters, once
 * the player has gone into the cube. The boot itself and its hand-over are not touched: the level
 * starts when it did, under a veil that lifts. Nothing with « animations réduites ».
 */
const OUT = 320, BACK = 900;

/** The colour of the light where R-01 stands, darkened: red in a room in alarm, amber in a warm one. */
export function placeColour(room: Pick<Room, 'floorPlan' | 'lighting'>, [x, , z]: readonly number[]): string {
  const here = room.floorPlan?.rooms.find(place => inRoom(place, x!, z!));
  const tint = (here && roomTint(here)) ?? [1, 1, 1], light = parseInt((room.lighting?.ambientColor ?? '#e8f8ff').slice(1), 16);
  const part = (k: 0 | 1 | 2) => Math.round(Math.min(1, (light >> (16 - 8 * k) & 255) / 255 * tint[k]) ** 1.6 * 92);
  return `rgb(${part(0)}, ${part(1)}, ${part(2)})`;
}

export function placeFade(stage: HTMLElement) {
  let veil: HTMLElement | undefined;
  const cover = (colour: string) => {
    if (!veil) {
      veil = document.createElement('div');
      veil.dataset.placeFade = '';
      veil.style.cssText = 'position:absolute;inset:0;z-index:40;pointer-events:none';
      stage.append(veil);
    }
    veil.style.background = colour;
    return veil;
  };
  const clear = () => { veil?.remove(); veil = undefined; };
  return {
    clear,
    /** The picture goes out; the veil stays until `back` or `clear`. */
    async out(colour: string) {
      if (reducedAnimations()) return;
      await cover(colour).animate([{ opacity: 0 }, { opacity: 1 }], { duration: OUT, easing: 'ease-in' }).finished.catch(() => undefined);
    },
    /** The colour of the new place under the boot, before it is handed over. */
    ready(colour: string) { if (!reducedAnimations()) cover(colour); },
    /** The veil lifts. */
    back() {
      const lifting = veil;
      if (!lifting) return;
      veil = undefined;
      void lifting.animate([{ opacity: 1 }, { opacity: 0 }], { duration: BACK, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => undefined).then(() => lifting.remove());
    },
  };
}
