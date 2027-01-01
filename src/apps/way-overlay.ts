import './way-overlay.css';
import type { Vec3 } from '../content/points-3d';
import type { WayDrawn } from '../content/ways';

/**
 * The ways of the level over the 3D view of « Construire » (TRAJETS-3, docs/191; greg, 2027-01-01: « un
 * trait avec des points qu'on peut déplacer »). The chosen object's: a thick line, an arrow on each part,
 * its numbered points and their « + ». Those of the other characters: thin, with small points; taking one
 * chooses its character and drags it at once. Drawn over the picture at each of its frames: nothing in the 3D scene.
 */
export interface WayOverlayHost {
  /** Page coordinates of a point of the room, none behind the camera. */
  spot(point: Vec3): readonly [number, number] | undefined;
  /** A point of another character's way is pressed. */
  take(id: string, index: number, event: PointerEvent): void;
  focus(): void;
}
export interface WayDots {
  readonly points: readonly Vec3[];
  readonly middles: readonly Vec3[];
  readonly chosen: number | undefined;
  grab(index: number, insert: boolean, event: PointerEvent): void;
}
export interface WayScene {
  /** The way of what is chosen; `dashed`: only offered. */
  readonly own?: (WayDrawn & { readonly dashed?: boolean }) | undefined;
  readonly others: readonly (WayDrawn & { readonly fixed?: boolean })[];
  /** Being traced by clicks: its points are only shown. */
  readonly tracing?: boolean;
}

/** A straight part is drawn in pieces: what passes behind the camera is left out, not the whole part. */
const PIECES = 12;
const NS = 'http://www.w3.org/2000/svg';
const svg = (name: string, className: string) => {
  const node = document.createElementNS(NS, name);
  node.setAttribute('class', className);
  return node;
};
type Spot = readonly [number, number];

/** The middle of a part and the way it goes there, for its arrow. */
export function middleOf(part: readonly Vec3[]): { readonly from: Vec3; readonly to: Vec3 } | undefined {
  const lengths = part.slice(1).map((point, index) => Math.hypot(...point.map((value, axis) => value - part[index]![axis]!)));
  let left = lengths.reduce((sum, length) => sum + length, 0) / 2;
  if (left < 0.1) return undefined;
  for (const [index, length] of lengths.entries()) {
    if (left <= length) {
      const point = (along: number) => part[index]!.map((value, axis) => value + (part[index + 1]![axis]! - value) * along / length) as unknown as Vec3;
      return { from: point(left - Math.min(0.05, left)), to: point(left) };
    }
    left -= length;
  }
  return undefined;
}

export function mountWayOverlay(stage: HTMLElement, host: WayOverlayHost) {
  const layer = document.createElement('div');
  layer.className = 'way-layer';
  layer.dataset.wayLayer = '';
  layer.hidden = true;
  const picture = svg('svg', 'way-lines');
  layer.append(picture);
  stage.append(layer);
  /** What follows the camera: placed again at each frame of the view. */
  let followed: ((corner: Spot) => void)[] = [], dots: ((corner: Spot) => void)[] = [];
  let dotNodes: HTMLElement[] = [], drawn: WayScene = { others: [] }, shownDots = false;

  function pinned(element: HTMLElement, at: Vec3) {
    return ([left, top]: Spot) => {
      const spot = host.spot(at);
      element.hidden = !spot;
      if (spot) element.style.transform = `translate(${(spot[0] - left).toFixed(1)}px, ${(spot[1] - top).toFixed(1)}px) translate(-50%, -50%)`;
    };
  }
  function line(way: WayDrawn, kind: 'own' | 'other', dashed = false) {
    const group = svg('g', `way-line way-${kind}${dashed ? ' way-offered' : ''}`);
    group.dataset.wayLine = way.id;
    group.dataset.wayParts = String(way.parts.length);
    const under = svg('path', 'way-under'), over = svg('path', 'way-over'), arrows = svg('path', 'way-arrows');
    group.append(under, over, arrows);
    picture.append(group);
    const heads = dashed ? [] : way.parts.map(middleOf).filter(head => head !== undefined);
    followed.push(([left, top]) => {
      let path = '', arrow = '';
      for (const part of way.parts) {
        let on = false;
        for (let index = 1; index < part.length; index++) {
          const a = part[index - 1]!, b = part[index]!;
          for (let piece = index === 1 ? 0 : 1; piece <= PIECES; piece++) {
            const spot = host.spot(a.map((value, axis) => value + (b[axis]! - value) * piece / PIECES) as unknown as Vec3);
            if (spot) path += `${on ? 'L' : 'M'}${(spot[0] - left).toFixed(1)} ${(spot[1] - top).toFixed(1)}`;
            on = spot !== undefined;
          }
        }
      }
      for (const { from, to } of heads) {
        const a = host.spot(from), b = host.spot(to);
        const length = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
        if (!a || !b || length < 0.2) continue;
        const [x, y] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], size = kind === 'own' ? 8 : 6, tip = [b[0] - left + x * size / 2, b[1] - top + y * size / 2] as const;
        const wing = (side: number) => `${(tip[0] - (x * size - side * y * size * 0.7)).toFixed(1)} ${(tip[1] - (y * size + side * x * size * 0.7)).toFixed(1)}`;
        arrow += `M${wing(1)}L${tip[0].toFixed(1)} ${tip[1].toFixed(1)}L${wing(-1)}`;
      }
      under.setAttribute('d', path + arrow);
      over.setAttribute('d', path);
      arrows.setAttribute('d', arrow);
    });
  }
  function mark(className: string, at: Vec3, words = '') {
    const node = document.createElement('span');
    node.className = className;
    node.textContent = words;
    layer.append(node);
    followed.push(pinned(node, at));
    return node;
  }
  function place() {
    if (layer.hidden) return;
    const { left, top } = layer.getBoundingClientRect();
    for (const follow of [...followed, ...dots]) follow([left, top]);
  }
  function update() {
    layer.hidden = !drawn.own && !drawn.others.length && !shownDots;
    place();
  }

  return {
    place,
    show(scene: WayScene) {
      drawn = scene;
      followed = [];
      picture.replaceChildren();
      for (const node of layer.querySelectorAll('.way-mark')) node.remove();
      for (const way of scene.others) {
        line(way, 'other');
        way.stops.slice(1).forEach((stop, index) => {
          const node = mark(`way-mark way-stop${way.fixed ? ' way-fixed' : ''}`, stop);
          node.dataset.wayStop = `${way.id}:${index}`;
          if (way.fixed) return;
          node.title = `Trajet de « ${way.label} », point ${index + 1} : tirer pour le déplacer`;
          node.onpointerdown = event => {
            if (event.button !== 0) return;
            event.preventDefault();
            event.stopPropagation();
            host.take(way.id, index, event);
            host.focus();
          };
        });
      }
      if (scene.own) {
        line(scene.own, 'own', scene.own.dashed);
        if (!scene.own.dashed) mark('way-mark way-start', scene.own.stops[0]!);
        if (scene.tracing) scene.own.stops.slice(1).forEach((stop, index) => mark('way-mark route-handle way-fixed', stop, String(index + 1)));
      }
      update();
    },
    /** The dots of the chosen way, to drag, and its « + » (none: not edited). */
    dots({ points, middles, chosen, grab }: WayDots) {
      for (const node of dotNodes) node.remove();
      dotNodes = [];
      shownDots = points.length + middles.length > 0;
      dots = [...points, ...middles].map((at, order) => {
        const insert = order >= points.length, index = insert ? order - points.length : order;
        const element = document.createElement('span');
        element.className = 'route-handle';
        if (insert) element.dataset.routePlus = String(index);
        else element.dataset.routeHandle = String(index);
        if (!insert && index === chosen) element.dataset.chosen = '';
        element.title = !insert ? `Point ${index + 1} : tirer pour le déplacer, Maj pour le monter ou le descendre ; ses flèches X, Y, Z ; Suppr pour le retirer`
          : !points.length ? 'Tirer pour lui donner un trajet : son premier point' : index === points.length ? 'Tirer pour ajouter un point à la suite' : 'Tirer pour ajouter un point ici';
        element.textContent = insert ? '+' : String(index + 1);
        element.onpointerdown = event => {
          event.preventDefault();
          event.stopPropagation();
          grab(index, insert, event);
          // The keys then act on that point.
          host.focus();
        };
        layer.append(element);
        dotNodes.push(element);
        return pinned(element, at);
      });
      update();
    },
  };
}
