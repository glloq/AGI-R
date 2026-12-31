import { LAMP_LOOK_SPECS, type LampLook } from '../../content/floor-plan-data';
import { kitImage } from './kit-pictures';

/** The kit lamp that draws a look: its own model, or the kit lamp of its light style. */
export function lampModel(look: LampLook): string {
  const spec = LAMP_LOOK_SPECS[look];
  return spec.model ?? { ceiling: 'lamp-ceiling', bulb: 'lamp-bulb', strip: 'lamp-strip' }[spec.style];
}

/** Pictogram of « the lamp of the room's style »: a small sun on a ceiling. */
let themePicture = '';
function themeImage() {
  if (!themePicture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    // Read back at once: on the graphics card, the read would wait for the picture of the room.
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      ctx.fillStyle = '#c9ccc8';
      ctx.fillRect(0, 0, 48, 8);
      ctx.strokeStyle = '#f2c14e';
      ctx.fillStyle = '#f2c14e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let ray = 0; ray < 8; ray++) {
        const angle = ray * Math.PI / 4;
        ctx.moveTo(24 + Math.cos(angle) * 11, 28 + Math.sin(angle) * 11);
        ctx.lineTo(24 + Math.cos(angle) * 17, 28 + Math.sin(angle) * 17);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(24, 28, 7, 0, Math.PI * 2);
      ctx.fill();
      themePicture = canvas.toDataURL('image/png');
    }
  }
  const image = document.createElement('img');
  image.alt = '';
  image.src = themePicture;
  return image;
}

/**
 * Picture tiles of the ceiling lamps (ADR 0085): one tile per kit lamp, no name on screen (the
 * name is the tooltip and the accessible name). `theme` adds a first tile for « the lamp of the
 * room's style » (value undefined).
 */
export function lampPicker(choose: (look: LampLook | undefined) => void, options: { readonly theme?: boolean; readonly large?: boolean } = {}) {
  const element = document.createElement('div');
  element.className = options.large ? 'lamp-picker lamp-picker-large' : 'lamp-picker';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'Lampe');
  let current: LampLook | undefined;
  const values: (LampLook | 'theme')[] = [...(options.theme ? ['theme' as const] : []), ...(Object.keys(LAMP_LOOK_SPECS) as LampLook[])];
  for (const value of values) {
    const button = document.createElement('button');
    button.type = 'button';
    const name = value === 'theme' ? 'Lampe du style de la pièce' : LAMP_LOOK_SPECS[value].label;
    button.title = name;
    button.setAttribute('aria-label', name);
    button.dataset.lampLook = value;
    button.append(value === 'theme' ? themeImage() : kitImage(lampModel(value)));
    button.onclick = () => {
      set(value === 'theme' ? undefined : value);
      choose(current);
    };
    element.append(button);
  }
  function set(look: LampLook | undefined) {
    current = look;
    element.dataset.value = look ?? '';
    for (const button of element.querySelectorAll<HTMLButtonElement>('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.lampLook === (look ?? 'theme')));
    }
  }
  set(undefined);
  return { element, set, value: () => current };
}
