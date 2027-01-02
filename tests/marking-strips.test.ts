// Textes longs et bas dans l'atlas des affiches : des lettres assez hautes pour être lues, sans page de plus.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { niveau1Room } from '../src/content/maps/niveau-1';
import type { Entity } from '../src/content/room';
import { atlasDecal, buildDecal, SharedDecals } from '../src/rendering/surfaces/decal';
import { paintMarking, textResolution, type Decal } from '../src/rendering/surfaces/marking';

type Drawn = { on: object; box: [number, number, number, number] };
let drawn: Drawn[], written: { words: string; y: number; font: string }[];
beforeEach(() => {
  drawn = [];
  written = [];
  const context = (canvas: object) => new Proxy({} as Record<string, unknown>, {
    get: (target, key) => key === 'drawImage' ? (_: unknown, ...box: Drawn['box']) => drawn.push({ on: canvas, box })
      : key === 'fillText' ? (words: string, _x: number, y: number) => written.push({ words, y, font: String(target.font) })
      : key === 'measureText' ? (text: string) => ({ width: text.length * 10 }) : String(key).endsWith('Gradient') ? () => ({ addColorStop: () => undefined }) : target[key as string] ?? (() => undefined),
  });
  vi.stubGlobal('document', { createElement: () => {
    const canvas = { width: 0, height: 0, getContext: () => context(canvas) };
    return canvas;
  } });
});
afterEach(() => vi.unstubAllGlobals());

const text = (id: string, words: string, width: number, height: number): Entity => ({
  id, label: id, position: [0, 1, 0], size: [width, height, 0.01], color: '#22313c', solid: false,
  mechanism: { type: 'decal', facing: '+z', content: 'text', text: words, textStyle: { font: 'condensed', bold: true, align: 'center', background: '#e6ebee' }, frame: 'none', clue: false, reveal: 'always' },
} as Entity);

it('un panneau long reçoit une image à la mesure de ses lettres, un petit texte garde la sienne', () => {
  const marking = (entity: Entity) => entity.mechanism as Decal;
  const rule = text('regle', 'Poussez chaque pièce\ndans le trou qui convient.', 3.6, 0.2);
  // Two lines in 1/18 of the width: 244 px left them under 6 px high.
  expect(textResolution(marking(rule), [3.6, 0.2], 244, 1012) / 18 * 0.8 / 2.15).toBeGreaterThan(20);
  expect(textResolution(marking(text('r', 'R-41', 0.16, 0.045)), [0.16, 0.045], 244, 1012)).toBe(244);
});

it('les textes du niveau 01 : aucune image n’en recouvre une autre, et pas plus de pages que de cellules pleines', () => {
  const shared = new SharedDecals();
  const pages = new Set<unknown>();
  let posters = 0;
  for (const entity of niveau1Room().entities) {
    const poster = atlasDecal(entity, shared, (_id, use) => use({} as CanvasImageSource));
    if (poster) { posters++; pages.add(poster.material.map); }
  }
  expect(posters).toBeGreaterThan(80);
  const seen = new Map<object, Drawn['box'][]>();
  // The last drawing of a picture is itself, without the copy that fills its border.
  for (const { on, box } of drawn) seen.set(on, [...seen.get(on) ?? [], box]);
  let pictures = 0;
  for (const boxes of seen.values()) {
    const own = boxes.filter(([x, y, w, h]) => !boxes.some(([X, Y, W, H]) => X === x + 6 && Y === y + 6 && W === w - 12 && H === h - 12));
    pictures += own.length;
    own.forEach(([x, y, w, h], index) => {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(6);
      expect(Math.max(x + w, y + h)).toBeLessThanOrEqual(1018);
      for (const [X, Y, W, H] of own.slice(index + 1)) expect(x + w + 12 <= X || X + W + 12 <= x || y + h + 12 <= Y || Y + H + 12 <= y).toBe(true);
    });
  }
  expect(pages.size).toBe(seen.size);
  expect(pages.size).toBeLessThanOrEqual(Math.ceil(pictures / 16));
});

it('planche de vue (docs/206) : chaque ligne est plus petite que celle du dessus, sans la case elles se valent', () => {
  const sizes = (taper: boolean) => {
    written = [];
    const board = text('mire', 'E\nF P\nT O Z', 1, 1), marking = board.mechanism as Decal;
    paintMarking({ ...marking, textStyle: { ...marking.textStyle!, ...(taper ? { taper: true as const } : {}) } }, '#000000', [1, 1]);
    expect(written.map(line => line.words)).toEqual(['E', 'F P', 'T O Z']);
    expect(written[0]!.y).toBeLessThan(written[1]!.y);
    expect(written[1]!.y).toBeLessThan(written[2]!.y);
    return written.map(line => Number(/([\d.]+)px/.exec(line.font)![1]));
  };
  const [first, second, third] = sizes(true) as [number, number, number];
  expect(second).toBeLessThan(first * 0.8);
  expect(third).toBeLessThan(second * 0.8);
  expect(new Set(sizes(false)).size).toBe(1);
});

it('KAKEMONO-1 : un affichage sur support cache ce qui est derrière lui, une affiche collée au mur reste une peinture', () => {
  const shared = new SharedDecals();
  const banner = niveau1Room().entities.find(entity => entity.id === 'totem-pub-1')!;
  const drawnWith = (id: string) => atlasDecal({ ...banner, id }, shared, (_id, use) => use({} as CanvasImageSource))!.material;
  const banners = ['totem-pub-1', 'totem-pub-2'].map(drawnWith);
  for (const material of banners) expect(material).toMatchObject({ transparent: false, depthWrite: true });
  // Same page of the atlas: one material, so one draw call for all of them.
  expect(banners[0]).toBe(banners[1]);
  const base = text('support', 'ACCUEIL', 0.4, 0.3);
  for (const support of ['plate', 'tent', 'tilted', 'stand', 'rollup', 'hanging'] as const) {
    const held = { ...base, size: [0.4, 0.8, 0.2], mechanism: { ...base.mechanism as Decal, support } } as Entity;
    expect(atlasDecal(held, shared)!.material.depthWrite).toBe(true);
    // A clue has a picture of its own, outside the atlas.
    const { mesh } = buildDecal({ ...held, mechanism: { ...held.mechanism as Decal, clue: true } } as Entity);
    expect(mesh.material).toMatchObject({ transparent: false, depthWrite: true });
  }
  expect(atlasDecal(base, shared)!.material).toMatchObject({ transparent: true, depthWrite: false });
});
