import { timedItems, type ItemSelection } from '../../content/animation/edit';
import type { AnimationClip, AnimationTrack } from '../../content/animation/schema';

/**
 * Multitrack timeline drawn on one 2D canvas: ruler, tracks, keys, bars, markers and play head.
 * It only draws when something changed (`invalidate`): no frame loop of its own, nothing while
 * the Studio rests. It knows nothing of the document but what its host gives it, and reports
 * gestures (scrub, select, move, add) without changing anything itself.
 */
export type TimelineRow = { readonly kind: 'group'; readonly name: string; readonly collapsed: boolean } | { readonly kind: 'track'; readonly track: AnimationTrack };

export interface TimelineHost {
  /** What the timeline says while no animation is open; undefined: how to make one. */
  empty?(): string | undefined;
  clip(): AnimationClip | undefined;
  rows(): readonly TimelineRow[];
  time(): number;
  selection(): ItemSelection;
  /** Track shown as selected (its row is lit). */
  activeTrack(): string | undefined;
  /** Seconds between two snap positions (0: free). */
  snap(): number;
  /** Duration of a clip played inside a sub-sequence bar. */
  clipDuration(id: string): number | undefined;
  /** Name of a camera, an entity, a clip or a gesture of R-01 shown on an item. */
  label(kind: 'camera' | 'clip' | 'behaviour' | 'gesture', id: string): string;
  /** Short name of an action of R-01 or of an event, in the author's words (ANIMER-2b). */
  itemText(item: { readonly do: string }): string;
  /** Seconds a gesture of R-01 lasts (undefined: no such gesture), drawn as a bar after its action. */
  gestureLength(id: string): number | undefined;
  scrub(time: number): void;
  select(selection: Map<string, Set<number>>, track: string | undefined): void;
  /** The selected items were dragged by `delta` seconds (one change). */
  move(delta: number): void;
  /** Double click on a track at `time`: add an item there. */
  add(track: string, time: number): void;
}

/** `text` cut with « … » to fit `width` pixels; empty when not even a letter and the dots fit. */
export function fitText(context: Pick<CanvasRenderingContext2D, 'measureText'>, text: string, width: number): string {
  if (context.measureText(text).width <= width) return text;
  for (let end = text.length - 1; end > 0; end--) {
    const cut = `${text.slice(0, end).trimEnd()}…`;
    if (context.measureText(cut).width <= width) return end >= 2 ? cut : '';
  }
  return '';
}

export const RULER = 24;
export const ROW = 26;
const PAD = 10;
const COLOURS = {
  back: '#111c24', row: '#15232c', rowAlt: '#182832', active: '#20404e', rule: '#2f4450', text: '#b9c7cd', dim: '#6f838c', beyond: 'rgba(0,0,0,.34)',
  key: '#d7a464', selected: '#ffe9a8', bar: '#3f7f9b', sub: '#7a5fb0', event: '#7fd08a', wait: '#e0a14a', shot: '#5fb3d7', robot: '#e07a8f', head: '#ff5f4f', marker: '#c9d36b',
} as const;
const STEPS = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60, 120] as const;

const eventColour = (item: { readonly do?: string }) => (item.do === 'wait' || item.do === 'wait-clip' ? COLOURS.wait : COLOURS.event);

export class Timeline {
  /** Pixels per second and seconds at the left edge. */
  private zoom = 80;
  private origin = 0;
  private dirty = false;
  private frame = 0;
  private width = 0;
  private height = 0;
  private drag: { kind: 'scrub' } | { kind: 'move'; from: number; delta: number } | { kind: 'box'; x: number; y: number; toX: number; toY: number; add: boolean } | undefined;
  private readonly observer: ResizeObserver;
  private readonly lifetime = new AbortController();

  constructor(readonly canvas: HTMLCanvasElement, private readonly host: TimelineHost) {
    this.observer = new ResizeObserver(() => this.invalidate());
    this.observer.observe(canvas.parentElement ?? canvas);
    const { signal } = this.lifetime;
    canvas.addEventListener('pointerdown', event => this.down(event), { signal });
    canvas.addEventListener('pointermove', event => this.moveTo(event), { signal });
    canvas.addEventListener('pointerup', event => this.up(event), { signal });
    canvas.addEventListener('lostpointercapture', () => { this.drag = undefined; this.invalidate(); }, { signal });
    canvas.addEventListener('dblclick', event => {
      const hit = this.rowAt(event.offsetY);
      if (hit?.kind === 'track' && event.offsetY > RULER) this.host.add(hit.track.id, this.snapped(this.timeAt(event.offsetX)));
    }, { signal });
    canvas.addEventListener('wheel', event => {
      if (event.ctrlKey || event.metaKey) {
        // Zoom around the pointer: the instant under it stays under it.
        event.preventDefault();
        const at = this.timeAt(event.offsetX);
        this.zoom = Math.max(4, Math.min(2400, this.zoom * (event.deltaY < 0 ? 1.25 : 0.8)));
        this.origin = Math.max(0, at - (event.offsetX - PAD) / this.zoom);
        this.invalidate();
      } else if (event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        event.preventDefault();
        this.origin = Math.max(0, this.origin + (event.deltaX || event.deltaY) / this.zoom);
        this.invalidate();
      }
    }, { signal, passive: false });
    this.invalidate();
  }

  /** Asks for one redraw at the next frame (several calls, one drawing). */
  invalidate() {
    if (this.dirty) return;
    this.dirty = true;
    this.frame = requestAnimationFrame(() => {
      this.dirty = false;
      this.draw();
    });
  }

  /** The whole clip in view. */
  fit() {
    const clip = this.host.clip();
    const width = this.canvas.parentElement?.clientWidth ?? this.width;
    if (!clip || width <= 2 * PAD) return;
    this.zoom = Math.max(4, (width - 2 * PAD - 12) / clip.duration);
    this.origin = 0;
    this.invalidate();
  }

  zoomBy(factor: number) {
    const centre = this.origin + (this.width / 2 - PAD) / this.zoom;
    this.zoom = Math.max(4, Math.min(2400, this.zoom * factor));
    this.origin = Math.max(0, centre - (this.width / 2 - PAD) / this.zoom);
    this.invalidate();
  }

  /** Keeps `time` in view (the play head while a preview runs). */
  reveal(time: number) {
    const span = (this.width - 2 * PAD) / this.zoom;
    if (time < this.origin) this.origin = Math.max(0, time - span * 0.1);
    else if (time > this.origin + span) this.origin = time - span * 0.9;
  }

  xOf(time: number) {
    return PAD + (time - this.origin) * this.zoom;
  }

  private timeAt(x: number) {
    return this.origin + (x - PAD) / this.zoom;
  }

  /** Where the play head goes for a pointer at `x`: it never sticks to where it already is. */
  private scrubTo(x: number) {
    this.host.scrub(this.snapped(this.timeAt(x), false));
  }

  /** The play head's line can be grabbed over any track, not only on the ruler. */
  private onHead(x: number) {
    return this.host.clip() !== undefined && Math.abs(this.xOf(this.host.time()) - x) <= 5;
  }

  private snapped(time: number, toHead = true) {
    const clip = this.host.clip();
    const step = this.host.snap();
    let result = step > 0 ? Math.round(time / step) * step : time;
    // The play head and the markers attract what passes within a few pixels.
    const near = 6 / this.zoom;
    for (const stop of [...(toHead ? [this.host.time()] : []), ...(clip?.markers ?? []).map(marker => marker.t)]) if (Math.abs(stop - time) < near) result = stop;
    return Math.max(0, Math.min(clip?.duration ?? Infinity, Math.round(result * 1000) / 1000));
  }

  private rowAt(y: number): TimelineRow | undefined {
    return y < RULER ? undefined : this.host.rows()[Math.floor((y - RULER) / ROW)];
  }

  /** Item of a track under the pointer: its index, or −1. */
  private itemAt(track: AnimationTrack, x: number): number {
    const items = timedItems(track);
    if (track.type === 'behaviour' || track.type === 'sub') {
      const [from, to] = this.barSpan(track);
      return x >= this.xOf(from) - 2 && x <= this.xOf(to) + 2 ? 0 : -1;
    }
    let best = -1;
    let distance = 8;
    items.forEach((item, index) => {
      const gap = Math.abs(this.xOf(item.t) - x);
      if (gap < distance) { best = index; distance = gap; }
    });
    return best;
  }

  private barSpan(track: Extract<AnimationTrack, { type: 'behaviour' | 'sub' }>): [number, number] {
    const duration = this.host.clip()?.duration ?? 0;
    if (track.type === 'behaviour') return [track.start, track.end ?? duration];
    const inner = this.host.clipDuration(track.clip) ?? 1;
    return [track.at, Math.min(duration, track.at + inner / track.speed * track.repeat)];
  }

  private down(event: PointerEvent) {
    if (event.button !== 0) return;
    this.canvas.focus();
    this.canvas.setPointerCapture(event.pointerId);
    const row = this.rowAt(event.offsetY);
    const index = row?.kind === 'track' ? this.itemAt(row.track, event.offsetX) : -1;
    // The ruler, a group's line and the play head itself (where no key lies under the pointer) move the play head.
    if (row?.kind !== 'track' || (index < 0 && !event.shiftKey && this.onHead(event.offsetX))) {
      this.drag = { kind: 'scrub' };
      if (row?.kind !== 'track') this.scrubTo(event.offsetX);
      return;
    }
    const selection = this.host.selection();
    if (index >= 0) {
      const picked = selection.get(row.track.id)?.has(index) === true;
      if (event.shiftKey) {
        // Shift adds or removes one item.
        const next = new Map([...selection].map(([track, items]) => [track, new Set(items)]));
        const items = next.get(row.track.id) ?? new Set<number>();
        if (picked) items.delete(index); else items.add(index);
        if (items.size) next.set(row.track.id, items); else next.delete(row.track.id);
        this.host.select(next, row.track.id);
      } else if (!picked) this.host.select(new Map([[row.track.id, new Set([index])]]), row.track.id);
      if (!row.track.locked) this.drag = { kind: 'move', from: this.timeAt(event.offsetX), delta: 0 };
    } else {
      this.drag = { kind: 'box', x: event.offsetX, y: event.offsetY, toX: event.offsetX, toY: event.offsetY, add: event.shiftKey };
      if (!event.shiftKey) this.host.select(new Map(), row.track.id);
    }
    this.invalidate();
  }

  private moveTo(event: PointerEvent) {
    const drag = this.drag;
    if (!drag) {
      const row = this.rowAt(event.offsetY);
      const scrubs = row?.kind !== 'track' || (this.itemAt(row.track, event.offsetX) < 0 && this.onHead(event.offsetX));
      this.canvas.style.cursor = scrubs ? 'ew-resize' : '';
      return;
    }
    if (drag.kind === 'scrub') this.scrubTo(event.offsetX);
    else if (drag.kind === 'move') {
      const step = this.host.snap();
      const raw = this.timeAt(event.offsetX) - drag.from;
      drag.delta = step > 0 ? Math.round(raw / step) * step : raw;
    } else {
      drag.toX = event.offsetX;
      drag.toY = event.offsetY;
    }
    this.invalidate();
  }

  private up(event: PointerEvent) {
    const drag = this.drag;
    this.drag = undefined;
    if (!drag) return;
    if (drag.kind === 'move' && Math.abs(drag.delta) > 1e-4) this.host.move(drag.delta);
    else if (drag.kind === 'box') {
      const moved = Math.abs(drag.toX - drag.x) > 3 || Math.abs(drag.toY - drag.y) > 3;
      if (!moved) {
        // A plain click on a row puts the play head there.
        this.scrubTo(event.offsetX);
      } else {
        const [left, right] = [Math.min(drag.x, drag.toX), Math.max(drag.x, drag.toX)];
        const [top, bottom] = [Math.min(drag.y, drag.toY), Math.max(drag.y, drag.toY)];
        const next = new Map<string, Set<number>>(drag.add ? [...this.host.selection()].map(([track, items]) => [track, new Set(items)]) : []);
        let first: string | undefined;
        this.host.rows().forEach((row, position) => {
          if (row.kind !== 'track') return;
          const y = RULER + position * ROW + ROW / 2;
          if (y < top || y > bottom) return;
          const items = next.get(row.track.id) ?? new Set<number>();
          timedItems(row.track).forEach((item, index) => {
            const x = this.xOf(item.t);
            if (x >= left && x <= right) items.add(index);
          });
          if (items.size) {
            next.set(row.track.id, items);
            first ??= row.track.id;
          }
        });
        this.host.select(next, first);
      }
    }
    this.invalidate();
  }

  private draw() {
    const canvas = this.canvas;
    const context = canvas.getContext('2d');
    const clip = this.host.clip();
    const rows = this.host.rows();
    const box = canvas.parentElement ?? canvas;
    const width = Math.max(120, box.clientWidth);
    const height = RULER + Math.max(1, rows.length) * ROW + 4;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (width !== this.width || height !== this.height || canvas.width !== Math.round(width * ratio)) {
      this.width = width;
      this.height = height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }
    if (!context) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = COLOURS.back;
    context.fillRect(0, 0, width, height);
    context.font = '11px system-ui, sans-serif';
    context.textBaseline = 'middle';
    if (!clip) {
      context.fillStyle = COLOURS.dim;
      context.fillText(this.host.empty?.() ?? 'Aucune animation : créez-en une avec « + », ou choisissez un comportement.', PAD, RULER + ROW / 2);
      return;
    }
    const selection = this.host.selection();
    const active = this.host.activeTrack();
    const moving = this.drag?.kind === 'move' ? this.drag.delta : 0;
    // Rows.
    rows.forEach((row, position) => {
      const y = RULER + position * ROW;
      context.fillStyle = row.kind === 'track' && row.track.id === active ? COLOURS.active : position % 2 ? COLOURS.rowAlt : COLOURS.row;
      context.fillRect(0, y, width, ROW - 1);
    });
    // Where the play head's instant will be written: the ruler's own labels leave it the place.
    const time = this.host.time();
    const head = Math.round(this.xOf(time)) + 0.5;
    const said = `${String(Number(time.toFixed(2))).replace('.', ',')} s`;
    const flag = context.measureText(said).width + 10;
    const left = Math.max(0, Math.min(width - flag, head - flag / 2));
    // Ruler: a label every step wide enough to read.
    const step = STEPS.find(size => size * this.zoom >= 56) ?? 300;
    context.fillStyle = COLOURS.row;
    context.fillRect(0, 0, width, RULER);
    context.strokeStyle = COLOURS.rule;
    context.fillStyle = COLOURS.text;
    context.lineWidth = 1;
    context.beginPath();
    for (let t = Math.floor(this.origin / step) * step; this.xOf(t) < width; t += step) {
      const x = Math.round(this.xOf(t)) + 0.5;
      if (x < PAD - 1) continue;
      context.moveTo(x, RULER - 8);
      context.lineTo(x, height);
      const label = `${String(Number(t.toFixed(2))).replace('.', ',')} s`;
      if (x + 3 > left + flag || x + 3 + context.measureText(label).width < left) context.fillText(label, x + 3, 9);
    }
    context.stroke();
    // Past the end of the clip.
    const end = this.xOf(clip.duration);
    if (end < width) {
      context.fillStyle = COLOURS.beyond;
      context.fillRect(end, 0, width - end, height);
      context.strokeStyle = COLOURS.dim;
      context.beginPath();
      context.moveTo(Math.round(end) + 0.5, 0);
      context.lineTo(Math.round(end) + 0.5, height);
      context.stroke();
    }
    // Markers (lot ANIMER-9): each name is cut before the next marker and drawn on the ruler's
    // colour, so close markers and the ruler's seconds never write over each other.
    const markers = [...(clip.markers ?? [])].sort((a, b) => a.t - b.t);
    markers.forEach((marker, index) => {
      const x = this.xOf(marker.t);
      context.fillStyle = COLOURS.marker;
      context.fillRect(Math.round(x), 12, 2, height - 12);
      const next = markers[index + 1];
      const room = (next ? this.xOf(next.t) : width) - x - 10;
      const label = fitText(context, marker.label, room);
      if (!label) return;
      context.fillStyle = COLOURS.row;
      context.fillRect(x + 3, 11, context.measureText(label).width + 4, 13);
      context.fillStyle = COLOURS.marker;
      context.fillText(label, x + 5, 18);
    });
    // Items.
    rows.forEach((row, position) => {
      const y = RULER + position * ROW + ROW / 2 - 0.5;
      if (row.kind === 'group') {
        context.fillStyle = COLOURS.dim;
        context.fillText(`${row.collapsed ? '▸' : '▾'} ${row.name}`, PAD, y);
        return;
      }
      const track = row.track;
      const picked = selection.get(track.id);
      const muted = !track.enabled || (clip.tracks.some(item => item.solo) && !track.solo);
      context.globalAlpha = muted ? 0.35 : 1;
      const shift = (index: number) => (picked?.has(index) ? moving : 0);
      if (track.type === 'behaviour' || track.type === 'sub') {
        const [from, to] = this.barSpan(track);
        const x = this.xOf(from + shift(0));
        const barWidth = Math.max(4, (to - from) * this.zoom);
        context.fillStyle = picked?.has(0) ? COLOURS.selected : track.type === 'sub' ? COLOURS.sub : COLOURS.bar;
        context.fillRect(x, y - 7, barWidth, 14);
        context.save();
        context.beginPath();
        context.rect(x, y - 7, barWidth, 14);
        context.clip();
        context.fillStyle = picked?.has(0) ? '#132129' : '#f2f7f8';
        context.fillText(track.type === 'sub' ? this.host.label('clip', track.clip) : this.host.label('behaviour', track.behaviour), x + 5, y);
        context.restore();
      } else {
        const items = timedItems(track);
        if (items.length > 1 && (track.type === 'keys' || track.type === 'signal' || track.type === 'camera')) {
          context.strokeStyle = COLOURS.dim;
          context.beginPath();
          context.moveTo(this.xOf(items[0]!.t), y);
          context.lineTo(this.xOf(items[items.length - 1]!.t), y);
          context.stroke();
        }
        items.forEach((item, index) => {
          const x = this.xOf(item.t + shift(index));
          const on = picked?.has(index) === true;
          const colour = on ? COLOURS.selected : track.type === 'events' ? eventColour(item as { do?: string }) : track.type === 'camera' ? COLOURS.shot : track.type === 'robot' ? COLOURS.robot : COLOURS.key;
          context.fillStyle = colour;
          context.beginPath();
          if (track.type === 'keys' || track.type === 'signal') {
            // A key reached at once (a state) is a square; an interpolated one a diamond.
            if ((item as { ease?: string }).ease === 'step') context.rect(x - 4, y - 4, 8, 8);
            else { context.moveTo(x, y - 6); context.lineTo(x + 6, y); context.lineTo(x, y + 6); context.lineTo(x - 6, y); }
          } else if (track.type === 'events') { context.moveTo(x - 5, y - 6); context.lineTo(x + 6, y); context.lineTo(x - 5, y + 6); }
          else if (track.type === 'camera') context.rect(x - 6, y - 5, 12, 10);
          else context.arc(x, y, 5.5, 0, Math.PI * 2);
          context.closePath();
          context.fill();
          if (on) {
            context.strokeStyle = '#132129';
            context.stroke();
          }
          // Room for a name: up to the next item of the track (ANIMER-2b: names no longer overlap).
          const next = items[index + 1];
          const space = next ? this.xOf(next.t + shift(index + 1)) - x - 16 : Infinity;
          if (track.type === 'camera') {
            context.fillStyle = COLOURS.text;
            context.fillText(fitText(context, this.host.label('camera', (item as unknown as { camera: string }).camera), space - 2), x + 10, y);
          } else if (track.type === 'robot' && (item as { do?: string }).do === 'gesture') {
            // A gesture plays on while the clip goes on: its length is a bar after the action, its name on it.
            const id = (item as unknown as { gesture: string }).gesture;
            const length = this.host.gestureLength(id);
            if (length) {
              context.globalAlpha *= 0.35;
              context.fillStyle = colour;
              context.fillRect(x + 6, y - 3, Math.max(0, this.xOf(item.t + shift(index) + length) - x - 6), 6);
              context.globalAlpha /= 0.35;
            }
            context.fillStyle = length === undefined ? COLOURS.wait : COLOURS.text;
            context.fillText(fitText(context, length === undefined ? `${id} (absent)` : this.host.label('gesture', id), space), x + 9, y);
          } else if (track.type === 'robot' || track.type === 'events') {
            // Its name in words, not its id in the data.
            const text = fitText(context, this.host.itemText(item as unknown as { do: string }), space);
            if (text) {
              context.fillStyle = COLOURS.dim;
              context.fillText(text, x + 9, y);
            }
          }
        });
      }
      context.globalAlpha = 1;
    });
    // Play head, its instant written on the ruler.
    context.strokeStyle = COLOURS.head;
    context.fillStyle = COLOURS.head;
    context.beginPath();
    context.moveTo(head, 0);
    context.lineTo(head, height);
    context.stroke();
    context.fillRect(left, 0, flag, 16);
    context.fillStyle = '#1b0d0a';
    context.fillText(said, left + 5, 8.5);
    if (this.drag?.kind === 'box') {
      const { x, y, toX, toY } = this.drag;
      context.strokeStyle = COLOURS.selected;
      context.setLineDash([4, 3]);
      context.strokeRect(Math.min(x, toX) + 0.5, Math.min(y, toY) + 0.5, Math.abs(toX - x), Math.abs(toY - y));
      context.setLineDash([]);
    }
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.lifetime.abort();
  }
}
