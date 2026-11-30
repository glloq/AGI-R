import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type Texture } from 'three';
import type { Entity, Mechanism } from '../../content/room';
import type { markingSymbols } from '../../content/surface-materials';
import { paintArtwork, paintDocument } from './artworks';

type Decal = Extract<Mechanism, { type: 'decal' }>;

/** Albedo of superimposition screens (sRGB hex). */
export const SCREEN_GREY = 0x707070;
type Symbol = (typeof markingSymbols)[number];

/** Painted size of a marking: the two box axes across its facing direction (width, height). */
export function decalExtent(entity: Pick<Entity, 'size'>, facing: Decal['facing']): [number, number] {
  const [w, h, d] = entity.size;
  if (facing[1] === 'x') return [d, h];
  if (facing[1] === 'y') return [w, d];
  return [w, h];
}

/** Symbols drawn in a unit square (-1..1, y down), stroked and filled with the marking colour. */
const symbols: Record<Symbol, (g: CanvasRenderingContext2D) => void> = {
  arrow(g) { g.moveTo(-0.8, 0.25); g.lineTo(0.1, 0.25); g.lineTo(0.1, 0.65); g.lineTo(0.85, 0); g.lineTo(0.1, -0.65); g.lineTo(0.1, -0.25); g.lineTo(-0.8, -0.25); g.closePath(); g.fill(); },
  circle(g) { g.arc(0, 0, 0.75, 0, Math.PI * 2); g.stroke(); },
  cross(g) { g.moveTo(-0.7, -0.7); g.lineTo(0.7, 0.7); g.moveTo(0.7, -0.7); g.lineTo(-0.7, 0.7); g.stroke(); },
  triangle(g) { g.moveTo(0, -0.8); g.lineTo(0.8, 0.65); g.lineTo(-0.8, 0.65); g.closePath(); g.stroke(); },
  square(g) { g.rect(-0.7, -0.7, 1.4, 1.4); g.stroke(); },
  star(g) {
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const radius = i % 2 ? 0.36 : 0.85;
      g.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    g.closePath();
    g.fill();
  },
  eye(g) {
    g.moveTo(-0.85, 0); g.quadraticCurveTo(0, -0.8, 0.85, 0); g.quadraticCurveTo(0, 0.8, -0.85, 0); g.stroke();
    g.beginPath(); g.arc(0, 0, 0.25, 0, Math.PI * 2); g.fill();
  },
  key(g) {
    g.arc(-0.45, 0, 0.3, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(-0.15, 0); g.lineTo(0.85, 0); g.moveTo(0.55, 0); g.lineTo(0.55, 0.3); g.moveTo(0.8, 0); g.lineTo(0.8, 0.25); g.stroke();
  },
  bolt(g) { g.moveTo(0.15, -0.9); g.lineTo(-0.5, 0.1); g.lineTo(-0.05, 0.1); g.lineTo(-0.2, 0.9); g.lineTo(0.5, -0.15); g.lineTo(0.05, -0.15); g.closePath(); g.fill(); },
  wave(g) {
    for (const offset of [-0.35, 0.35]) {
      g.moveTo(-0.85, offset);
      for (let x = -0.85; x <= 0.85; x += 0.05) g.lineTo(x, offset + Math.sin(x * Math.PI * 2) * 0.18);
    }
    g.stroke();
  },
};

/**
 * Paints a text or symbol marking on a transparent canvas sized to the painted area (at most
 * `resolution` pixels on its long side), so letters keep their proportions on any surface.
 */
export function paintMarking(marking: Decal, color: string, extent: [number, number], resolution = 256) {
  const aspect = extent[0] / extent[1];
  const width = Math.max(16, Math.round(aspect >= 1 ? resolution : resolution * aspect));
  const height = Math.max(16, Math.round(aspect >= 1 ? resolution / aspect : resolution));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  g.fillStyle = g.strokeStyle = color;
  g.lineJoin = g.lineCap = 'round';
  if (marking.content === 'text' && marking.text) {
    let size = height * 0.8;
    g.font = `700 ${size}px sans-serif`;
    const measured = g.measureText(marking.text).width;
    if (measured > width * 0.92) size *= width * 0.92 / measured;
    g.font = `700 ${size}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(marking.text, width / 2, height / 2);
  } else if (marking.content === 'symbol' && marking.symbol) {
    const unit = Math.min(width, height) / 2;
    g.translate(width / 2, height / 2);
    g.scale(unit, unit);
    g.lineWidth = 0.16;
    g.beginPath();
    symbols[marking.symbol](g);
  }
  return canvas;
}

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
      : marking.content === 'texture' ? undefined : paintMarking(marking, entity.color, extent);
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
