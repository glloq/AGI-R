import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type Texture } from 'three';
import type { Entity } from '../../content/room';
import { paintArtwork, paintDocument } from './artworks';
import { decalExtent, paintMarking, SCREEN_GREY } from './marking';

export { decalExtent, paintMarking, SCREEN_GREY };

/**
 * A painted marking: a plane 2 mm in front of its box, on the side named by `facing`. It never
 * casts shadows, is never batched, and a clue marking glows a little (emissive copy of its own
 * picture) so it stays readable whatever the lighting budget or quality profile.
 */
export function buildDecal(entity: Entity, imported?: (id: string) => Texture) {
  const marking = entity.mechanism;
  if (marking?.type !== 'decal') throw new Error('Not a marking');
  const extent = decalExtent(entity, marking.facing);
  const picture = marking.content === 'artwork' && marking.artwork ? paintArtwork(marking.artwork, extent, marking.frame)
    : marking.content === 'document' && marking.document ? paintDocument(marking.document, extent)
      // Several lines of text get a sharper picture, so a text clue stays readable in every profile.
      : marking.content === 'texture' ? undefined : paintMarking(marking, entity.color, extent, marking.text?.includes('\n') ? 512 : 256);
  const ownedTexture = picture ? new CanvasTexture(picture) : undefined;
  if (ownedTexture) ownedTexture.colorSpace = SRGBColorSpace;
  const map = ownedTexture ?? (marking.texture && imported ? imported(marking.texture) : undefined);
  // A superimposition screen (visual secret) only reflects light: glowing would add its own
  // picture everywhere and wash out what the projected photo reveals.
  const glow = marking.clue && !marking.match;
  const material = new MeshStandardMaterial({
    // A grey screen, like a real projection screen: room light barely shows on it while the
    // projector (far stronger) still reaches full white, so the revealed secret keeps its contrast.
    color: marking.match ? SCREEN_GREY : 0xffffff,
    map, transparent: true, alphaTest: 0.05, depthWrite: false, roughness: 0.9,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    emissive: glow ? 0xffffff : 0x000000, emissiveMap: glow ? map ?? null : null, emissiveIntensity: glow ? 0.45 : 0,
  });
  material.name = `marking:${entity.id}`;
  const geometry = new PlaneGeometry(extent[0], extent[1]);
  const axis = marking.facing[1];
  const sign = marking.facing[0] === '+' ? 1 : -1;
  if (axis === 'x') geometry.rotateY(sign * Math.PI / 2);
  else if (axis === 'y') geometry.rotateX(-sign * Math.PI / 2);
  else if (sign < 0) geometry.rotateY(Math.PI);
  const offset = entity.size[axis === 'x' ? 0 : axis === 'y' ? 1 : 2] / 2 + 0.002;
  geometry.translate(axis === 'x' ? sign * offset : 0, axis === 'y' ? sign * offset : 0, axis === 'z' ? sign * offset : 0);
  const mesh = new Mesh(geometry, material);
  mesh.name = entity.id;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.renderOrder = 1;
  mesh.userData.agirMarking = true;
  return { mesh, resources: [geometry, material, ...(ownedTexture ? [ownedTexture] : [])] };
}
