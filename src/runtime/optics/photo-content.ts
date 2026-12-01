import { bundledImage } from '../../content/image-library';
import { visualSharePair, type Picture } from '../../content/visual-secret';
import type { PhotoContent } from '../robot-projector';
import type { SlidePoint } from './photo-path';

/**
 * What a projected photo shows at a slide point, for the logic (lot O4): never the captured
 * pixels (they depend on the profile, the GPU and the exposure), only the authored pictures the
 * photo caught, regenerated from their recipe (deterministic, docs/27 § 3, point 2).
 */
const pictures = new Map<string, Picture | null>();

function authored(image: string): Picture | null {
  let picture = pictures.get(image);
  if (picture === undefined) {
    const recipe = bundledImage(image)?.recipe;
    picture = recipe ? visualSharePair(recipe.secret, recipe.kind, recipe.seed, recipe.scale)[recipe.part] : null;
    pictures.set(image, picture);
  }
  return picture;
}

/**
 * Brightness (0–1) of the photo at slide point (u, v), taking the player's mirrors into account:
 * the last authored picture of the photo covering that point, or undefined when the photo shows
 * nothing the logic knows there (light without a known pattern).
 */
export function contentLuminance(content: PhotoContent, [u, v]: SlidePoint, flip: readonly [boolean, boolean] = [false, false]): number | undefined {
  const x = (flip[0] ? -u : u) + 0.5;
  const y = 0.5 - (flip[1] ? -v : v);
  for (let index = content.images.length - 1; index >= 0; index--) {
    const { image, rect } = content.images[index]!;
    if (x < rect[0] || x > rect[2] || y < rect[1] || y > rect[3]) continue;
    const picture = authored(image);
    if (!picture) return undefined;
    const px = Math.min(picture.width - 1, Math.floor((x - rect[0]) / Math.max(1e-9, rect[2] - rect[0]) * picture.width));
    const py = Math.min(picture.height - 1, Math.floor((y - rect[1]) / Math.max(1e-9, rect[3] - rect[1]) * picture.height));
    return picture.pixels[py * picture.width + px]! / 255;
  }
  return undefined;
}
