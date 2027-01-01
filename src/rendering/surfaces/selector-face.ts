import { Mesh, PlaneGeometry } from 'three';
import type { Entity } from '../../content/room';
import { FACE, selectorAngle } from '../../content/selector-face';
import type { SharedDecals } from './decal';

const PIXELS = 244;
const INK = '#23282c';

/**
 * The names of a rotary selector around its knob, its title below (docs/195): a picture of the shared
 * poster atlas laid on the plate, so it costs no material and no texture of its own.
 */
export function buildSelectorFace(entity: Entity, size: readonly [number, number, number], shared: SharedDecals): Mesh | undefined {
  const mechanism = entity.mechanism;
  if (mechanism?.type !== 'selector' || !mechanism.face) return undefined;
  const { labels, face: { title } } = mechanism;
  const [width, height, depth] = size, aspect = width / height;
  const { material, rect } = shared.acquire(`selector:${JSON.stringify([labels, title])}:${aspect.toFixed(3)}`, aspect, fill => {
    // Twice as large, then reduced into its cell: small letters stay clean.
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(aspect >= 1 ? PIXELS * 2 : PIXELS * 2 * aspect);
    canvas.height = Math.round(canvas.width / aspect);
    const g = canvas.getContext('2d');
    if (!g) return;
    const half = Math.min(canvas.width, canvas.height) / 2;
    g.translate(canvas.width / 2, canvas.height / 2);
    g.fillStyle = INK;
    g.textBaseline = 'middle';
    const places = labels.map((label, index) => {
      const angle = selectorAngle(labels.length, index), side = Math.sin(angle);
      const align = side > 0.2 ? 'left' : side < -0.2 ? 'right' : 'center';
      const x = side * FACE.names * half, room = align === 'center' ? canvas.width * 0.9 : canvas.width / 2 * 0.95 - Math.abs(x);
      return { label, align, x, y: -Math.cos(angle) * FACE.names * half - (align === 'center' ? half * 0.1 : 0), room } as const;
    });
    // One size for all: the largest at which each name fits beside its mark.
    const font = (px: number, weight = 600) => { g.font = `${weight} ${px}px system-ui, sans-serif`; };
    let px = half * Math.min(0.28, 0.9 * FACE.names * (selectorAngle(labels.length, 1) - selectorAngle(labels.length, 0)));
    font(px);
    px *= Math.min(1, ...places.map(({ label, room }) => room / g.measureText(label).width));
    font(px);
    for (const { label, align, x, y } of places) {
      g.textAlign = align;
      g.fillText(label, x, y);
    }
    if (title) {
      let big = half * 0.23;
      font(big, 800);
      big *= Math.min(1, canvas.width * 0.9 / g.measureText(title).width);
      font(big, 800);
      g.textAlign = 'center';
      g.fillText(title, 0, half * 0.82);
    }
    fill(canvas);
  }, true);
  const geometry = new PlaneGeometry(width, height);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, rect[0] + uv.getX(i) * (rect[2] - rect[0]), rect[1] + uv.getY(i) * (rect[3] - rect[1]));
  // On the front of the plate of the knob (kit lot 32), behind the knob.
  geometry.translate(0, 0, -0.25 * depth + 0.0025);
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  mesh.userData.agirMarking = true;
  return mesh;
}
