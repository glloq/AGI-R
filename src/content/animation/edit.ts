import { remapMoves } from '../own-moves';
import { placeView } from './camera-view';
import { properties, type AnimationValue, type PropertyId } from './properties';
import { GESTURE_LIMITS, type RobotGesture } from './gesture';
import { gestureIdOf } from './gesture-edit';
import { ANIMATION_LIBRARY_VERSION, ANIMATION_LIMITS, type AnimationCamera, type AnimationClip, type AnimationEvent, type AnimationLibrary, type Animations, type AnimationTrack, type CameraView, type RobotAction, type Stagger } from './schema';

/**
 * Editing operations of the Studio on animation data. Pure functions: each returns a new value
 * and never touches its arguments, so one call is one undo step of the editor and every
 * operation is tested without a page. Nothing here validates: the room schema does, when the
 * editor commits the document.
 */
export const EMPTY_ANIMATIONS: Animations = { clips: [], cameras: [] };

/** What a room holds for these operations (a structural view: no import of the room schema). */
interface EntityLike { readonly id: string; readonly mechanism?: { readonly type: string; readonly clip?: string } | undefined; readonly parent?: string | undefined }
interface LinkLike { readonly from: string; readonly to: string }
export interface AnimatedRoom<E extends EntityLike = EntityLike, L extends LinkLike = LinkLike> {
  readonly entities: readonly E[];
  readonly links: readonly L[];
  readonly animations?: Animations | undefined;
}

/** A stable id made from a label (« Porte du sas » → `porte-du-sas`), unique among `taken`. */
export function freshId(label: string, taken: Iterable<string>, fallback = 'animation'): string {
  const used = new Set(taken);
  const base = (label.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^[^a-z]+/, '') || fallback).slice(0, 56);
  if (!used.has(base)) return base;
  for (let index = 2; ; index++) {
    const candidate = `${base}-${index}`;
    if (!used.has(candidate)) return candidate;
  }
}

const round = (time: number) => Math.round(time * 1000) / 1000;
const clampTime = (time: number, duration: number) => round(Math.max(0, Math.min(duration, time)));

// ---- Clips ------------------------------------------------------------------------------------

export function findClip(animations: Animations | undefined, id: string | undefined) {
  return id === undefined ? undefined : animations?.clips.find(clip => clip.id === id);
}

export function newClip(animations: Animations | undefined, label: string, more: Partial<AnimationClip> = {}): AnimationClip {
  return {
    id: freshId(label, (animations?.clips ?? []).map(clip => clip.id)), label: label.slice(0, 60) || 'Animation', duration: 2, delay: 0, speed: 1, loop: 'none', end: 'hold',
    autoplay: false, phase: 0, priority: 0, tracks: [], ...more,
  };
}

export function addClip(animations: Animations | undefined, clip: AnimationClip): Animations {
  const current = animations ?? EMPTY_ANIMATIONS;
  return { ...current, clips: [...current.clips, clip] };
}

export function updateClip(animations: Animations, id: string, change: (clip: AnimationClip) => AnimationClip): Animations {
  return { ...animations, clips: animations.clips.map(clip => (clip.id === id ? change(clip) : clip)) };
}

/** A copy of a clip under a new id (« … copie »), with its tracks. */
export function duplicateClip(animations: Animations, id: string): { animations: Animations; id: string } | undefined {
  const source = findClip(animations, id);
  if (!source) return undefined;
  const label = `${source.label} copie`.slice(0, 60);
  const copy: AnimationClip = { ...structuredClone(source), id: freshId(label, animations.clips.map(clip => clip.id)), label, autoplay: false };
  return { animations: { ...animations, clips: [...animations.clips, copy] }, id: copy.id };
}

/** Entities of the room that name the clip: its controllers and its reading blocks. */
export function clipUsers<E extends EntityLike>(room: AnimatedRoom<E>, id: string): E[] {
  return room.entities.filter(entity => entity.mechanism?.clip === id);
}

/** Clips that start, stop, wait for or contain the clip. */
export function clipReferences(animations: Animations, id: string): string[] {
  return animations.clips.filter(clip => clip.id !== id && clip.tracks.some(track =>
    (track.type === 'sub' && track.clip === id) || (track.type === 'events' && track.events.some(event => 'clip' in event && event.clip === id)))).map(clip => clip.id);
}

/** Removes from a clip what names `gone` (an event, a sub-sequence); tracks left empty go too. */
function withoutClipReferences(clip: AnimationClip, gone: string): AnimationClip {
  const tracks = clip.tracks.flatMap((track): AnimationTrack[] => {
    if (track.type === 'sub') return track.clip === gone ? [] : [track];
    if (track.type !== 'events') return [track];
    const events = track.events.filter(event => !('clip' in event) || event.clip !== gone);
    return events.length ? [{ ...track, events }] : [];
  });
  return tracks.length === clip.tracks.length && tracks.every((track, index) => track === clip.tracks[index]) ? clip : { ...clip, tracks };
}

/**
 * Deletes a clip and everything that named it: events and sub-sequences of other clips, and the
 * controllers and reading blocks of the room (with their links). `removed` lists those entities.
 */
export function removeClip<R extends AnimatedRoom>(room: R, id: string): { room: R; removed: string[] } {
  const animations = room.animations;
  if (!animations) return { room, removed: [] };
  const removed = clipUsers(room, id).map(entity => entity.id);
  const gone = new Set(removed);
  const clips = animations.clips.filter(clip => clip.id !== id).map(clip => withoutClipReferences(clip, id));
  const cleaned = removed.length ? removeEntityReferences({ ...animations, clips }, gone) : { ...animations, clips };
  return {
    room: {
      ...room, animations: cleaned,
      entities: room.entities.filter(entity => !gone.has(entity.id)).map(entity => (entity.parent !== undefined && gone.has(entity.parent) ? { ...entity, parent: undefined } : entity)).map(entity => remapMoves(entity, id, undefined)),
      links: room.links.filter(link => !gone.has(link.from) && !gone.has(link.to)),
    },
    removed,
  };
}

/** Gives a clip another id, everywhere it is named (events, sub-sequences, controllers, readers). */
export function renameClip<R extends AnimatedRoom>(room: R, id: string, next: string): R {
  const animations = room.animations;
  if (!animations || id === next) return room;
  const clips = animations.clips.map(clip => ({
    ...clip, id: clip.id === id ? next : clip.id,
    tracks: clip.tracks.map((track): AnimationTrack => {
      if (track.type === 'sub') return track.clip === id ? { ...track, clip: next } : track;
      if (track.type !== 'events') return track;
      return { ...track, events: track.events.map(event => ('clip' in event && event.clip === id ? { ...event, clip: next } : event)) };
    }),
  }));
  return {
    ...room, animations: { ...animations, clips },
    entities: room.entities.map(entity => (entity.mechanism?.clip === id ? { ...entity, mechanism: { ...entity.mechanism, clip: next } } : entity)).map(entity => remapMoves(entity, id, next)),
  };
}

// ---- Tracks -----------------------------------------------------------------------------------

export function findTrack(clip: AnimationClip | undefined, id: string | undefined) {
  return id === undefined ? undefined : clip?.tracks.find(track => track.id === id);
}

export function trackId(clip: AnimationClip, base: string) {
  return freshId(base, clip.tracks.map(track => track.id), 'piste');
}

export function addTrack(clip: AnimationClip, track: AnimationTrack, at = clip.tracks.length): AnimationClip {
  const tracks = [...clip.tracks];
  tracks.splice(Math.max(0, Math.min(tracks.length, at)), 0, track);
  return { ...clip, tracks };
}

/**
 * Adds tracks made elsewhere (a ready-made behaviour) to a clip: their ids are made unique in it
 * and the clip grows to `duration` when they need more time. Undefined beyond the track limit.
 */
export function appendTracks(clip: AnimationClip, tracks: readonly AnimationTrack[], duration = 0): AnimationClip | undefined {
  if (clip.tracks.length + tracks.length > ANIMATION_LIMITS.tracks) return undefined;
  let next = clip;
  for (const track of tracks) next = addTrack(next, { ...track, id: trackId(next, track.id) });
  return duration > next.duration ? { ...next, duration } : next;
}

export function updateTrack(clip: AnimationClip, id: string, change: (track: AnimationTrack) => AnimationTrack): AnimationClip {
  return { ...clip, tracks: clip.tracks.map(track => (track.id === id ? change(track) : track)) };
}

export function removeTracks(clip: AnimationClip, ids: ReadonlySet<string>): AnimationClip {
  return { ...clip, tracks: clip.tracks.filter(track => !ids.has(track.id)) };
}

export function duplicateTrack(clip: AnimationClip, id: string): { clip: AnimationClip; id: string } | undefined {
  const index = clip.tracks.findIndex(track => track.id === id);
  const source = clip.tracks[index];
  if (!source || clip.tracks.length >= ANIMATION_LIMITS.tracks) return undefined;
  // One camera track and one robot track per clip: those are not duplicated.
  if (source.type === 'camera' || source.type === 'robot') return undefined;
  const copy = { ...structuredClone(source), id: trackId(clip, source.id), ...(source.label ? { label: `${source.label} copie`.slice(0, 60) } : {}) };
  if (copy.type === 'signal') copy.channel = freshId(copy.channel, clip.tracks.flatMap(track => (track.type === 'signal' ? [track.channel] : [])), 'canal');
  return { clip: addTrack(clip, copy, index + 1), id: copy.id };
}

/** Moves a track up (−1) or down (+1) in the list: the lower track wins among equal writers of a clip. */
export function moveTrack(clip: AnimationClip, id: string, delta: number): AnimationClip {
  const from = clip.tracks.findIndex(track => track.id === id);
  const to = Math.max(0, Math.min(clip.tracks.length - 1, from + delta));
  if (from < 0 || to === from) return clip;
  const tracks = [...clip.tracks];
  const [moved] = tracks.splice(from, 1);
  tracks.splice(to, 0, moved!);
  return { ...clip, tracks };
}

/** Name shown for a track without a label: what it animates. */
export function trackTitle(track: AnimationTrack): string {
  if (track.label) return track.label;
  switch (track.type) {
    // A joint says which one (ANIMER-3): six « Pièce articulée » rows could not be told apart.
    case 'keys': return track.property === 'model.part' && track.part ? `Articulation « ${track.part} »` : properties[track.property].label;
    case 'behaviour': return properties[track.property].label;
    case 'signal': return `Signal « ${track.channel} »`;
    case 'events': return 'Événements';
    case 'camera': return 'Caméra';
    case 'robot': return 'Robot R-01';
    case 'sub': return `Sous-séquence « ${track.clip} »`;
  }
}

// ---- Timed items (keys, events, shots, robot actions) -----------------------------------------

/** What sits on the time line of a track. A behaviour or a sub-sequence is one bar: its start. */
export interface TimedItem { readonly t: number }

export function timedItems(track: AnimationTrack): readonly TimedItem[] {
  switch (track.type) {
    case 'keys': case 'signal': return track.keys;
    case 'events': return track.events;
    case 'camera': return track.shots;
    case 'robot': return track.actions;
    case 'behaviour': return [{ t: track.start }];
    case 'sub': return [{ t: track.at }];
  }
}

/** The track with its items replaced (sorted by time). An empty list is refused: `undefined`. */
function withItems(track: AnimationTrack, items: readonly TimedItem[]): AnimationTrack | undefined {
  if (!items.length) return undefined;
  const sorted = [...items].sort((a, b) => a.t - b.t);
  switch (track.type) {
    case 'keys': return { ...track, keys: sorted as typeof track.keys };
    case 'signal': return { ...track, keys: sorted as typeof track.keys };
    case 'events': return { ...track, events: sorted as typeof track.events };
    case 'camera': return { ...track, shots: sorted as typeof track.shots };
    case 'robot': return { ...track, actions: sorted as typeof track.actions };
    case 'behaviour': return { ...track, start: sorted[0]!.t, ...(track.end !== undefined ? { end: round(track.end + sorted[0]!.t - track.start) } : {}) };
    case 'sub': return { ...track, at: sorted[0]!.t };
  }
}

const SAME_TIME = 1e-4;

/**
 * Sets the value of a keys track at `time`: replaces the key there, or adds one. The new key
 * takes `ease` (the track keeps the others as they are).
 */
export function setKey<T extends Extract<AnimationTrack, { type: 'keys' | 'signal' }>>(track: T, time: number, value: AnimationValue, ease?: T['keys'][number]['ease']): T {
  const t = round(time);
  const at = track.keys.findIndex(key => Math.abs(key.t - t) < SAME_TIME);
  const stored = (typeof value === 'object' ? [...value] : value) as T['keys'][number]['v'];
  const keys = at >= 0
    ? track.keys.map((key, index) => (index === at ? { ...key, v: stored } : key))
    : [...track.keys, { t, v: stored, ...(ease ? { ease } : {}) }].sort((a, b) => a.t - b.t);
  return { ...track, keys } as T;
}

/** The track with one of its items replaced (keys, events, shots and actions; sorted again by time). */
export function replaceItem(track: AnimationTrack, index: number, item: TimedItem): AnimationTrack {
  if (track.type === 'behaviour' || track.type === 'sub') return track;
  return withItems(track, timedItems(track).map((other, position) => (position === index ? item : other))) ?? track;
}

/** The track with one more item (replacing the one at the same time). */
export function addItem(track: AnimationTrack, item: TimedItem): AnimationTrack {
  if (track.type === 'behaviour' || track.type === 'sub') return track;
  return withItems(track, [...timedItems(track).filter(other => Math.abs(other.t - item.t) >= SAME_TIME), { ...item, t: round(item.t) }]) ?? track;
}

/** Index of the item of a track at `time`, if any. */
export function itemAt(track: AnimationTrack, time: number): number {
  return timedItems(track).findIndex(item => Math.abs(item.t - time) < SAME_TIME);
}

/** A selection of items in a clip: for each track id, the indexes of its items. */
export type ItemSelection = ReadonlyMap<string, ReadonlySet<number>>;

const pickedOf = (selection: ItemSelection, track: AnimationTrack) => selection.get(track.id);

/**
 * Moves the selected items by `delta` seconds, kept inside the clip. Two items of one track
 * never share a time: a moved item replaces the one it lands on. Returns the clip and where the
 * selection now is.
 */
export function moveItems(clip: AnimationClip, selection: ItemSelection, delta: number): { clip: AnimationClip; selection: Map<string, Set<number>> } {
  // The whole selection moves as one block: it stops when its first or last item reaches an end.
  let low = Infinity;
  let high = -Infinity;
  for (const track of clip.tracks) {
    const picked = pickedOf(selection, track);
    if (!picked?.size || track.locked) continue;
    timedItems(track).forEach((item, index) => {
      if (!picked.has(index)) return;
      low = Math.min(low, item.t);
      high = Math.max(high, item.t);
    });
  }
  const next = new Map<string, Set<number>>();
  if (low === Infinity) return { clip, selection: next };
  const shift = round(Math.max(-low, Math.min(clip.duration - high, delta)));
  const tracks = clip.tracks.map(track => {
    const picked = pickedOf(selection, track);
    if (!picked?.size || track.locked) return track;
    const items = timedItems(track);
    const moved = items.flatMap((item, index) => (picked.has(index) ? [{ ...item, t: clampTime(item.t + shift, clip.duration) }] : []));
    const kept = items.filter((item, index) => !picked.has(index) && !moved.some(other => Math.abs(other.t - item.t) < SAME_TIME));
    const result = withItems(track, [...kept, ...moved]);
    if (!result) return track;
    const times = new Set(moved.map(item => item.t));
    next.set(track.id, new Set(timedItems(result).flatMap((item, index) => (times.has(item.t) ? [index] : []))));
    return result;
  });
  return { clip: { ...clip, tracks }, selection: next };
}

/** Deletes the selected items. A track whose every item is deleted goes with them. */
export function deleteItems(clip: AnimationClip, selection: ItemSelection): AnimationClip {
  const tracks = clip.tracks.flatMap(track => {
    const picked = pickedOf(selection, track);
    if (!picked?.size || track.locked) return [track];
    const result = withItems(track, timedItems(track).filter((_, index) => !picked.has(index)));
    return result ? [result] : [];
  });
  return { ...clip, tracks };
}

/** Copies of the selected items, `delta` seconds later (replacing what they land on). */
export function duplicateItems(clip: AnimationClip, selection: ItemSelection, delta: number): { clip: AnimationClip; selection: Map<string, Set<number>> } {
  const next = new Map<string, Set<number>>();
  const tracks = clip.tracks.map(track => {
    const picked = pickedOf(selection, track);
    if (!picked?.size || track.locked || track.type === 'behaviour' || track.type === 'sub') return track;
    const items = timedItems(track);
    const copies = items.flatMap((item, index) => (picked.has(index) && item.t + delta <= clip.duration + SAME_TIME ? [{ ...structuredClone(item), t: clampTime(item.t + delta, clip.duration) }] : []));
    const kept = items.filter(item => !copies.some(copy => Math.abs(copy.t - item.t) < SAME_TIME));
    const result = withItems(track, [...kept, ...copies]);
    if (!result) return track;
    const times = new Set(copies.map(item => item.t));
    next.set(track.id, new Set(timedItems(result).flatMap((item, index) => (times.has(item.t) ? [index] : []))));
    return result;
  });
  return { clip: { ...clip, tracks }, selection: next };
}

/** Plays the selected items backwards inside the span they cover: the last value comes first. */
export function reverseItems(clip: AnimationClip, selection: ItemSelection): AnimationClip {
  const tracks = clip.tracks.map(track => {
    const picked = pickedOf(selection, track);
    if (!picked || picked.size < 2 || track.locked) return track;
    const items = timedItems(track);
    const chosen = items.filter((_, index) => picked.has(index));
    const first = chosen[0]!.t;
    const last = chosen[chosen.length - 1]!.t;
    const mirrored = chosen.map(item => ({ ...item, t: round(first + last - item.t) }));
    return withItems(track, [...items.filter((_, index) => !picked.has(index)), ...mirrored]) ?? track;
  });
  return { ...clip, tracks };
}

/** Stretches the selected items around their first one by `factor` (resizing a group of keys). */
export function scaleItems(clip: AnimationClip, selection: ItemSelection, factor: number): AnimationClip {
  const tracks = clip.tracks.map(track => {
    const picked = pickedOf(selection, track);
    if (!picked || picked.size < 2 || track.locked) return track;
    const items = timedItems(track);
    const chosen = items.filter((_, index) => picked.has(index));
    const first = chosen[0]!.t;
    const scaled = chosen.map(item => ({ ...item, t: clampTime(first + (item.t - first) * factor, clip.duration) }));
    const unique = scaled.filter((item, index) => scaled.findIndex(other => Math.abs(other.t - item.t) < SAME_TIME) === index);
    const kept = items.filter((item, index) => !picked.has(index) && !unique.some(other => Math.abs(other.t - item.t) < SAME_TIME));
    return withItems(track, [...kept, ...unique]) ?? track;
  });
  return { ...clip, tracks };
}

/** Items copied from a clip: per track, the items with times counted from the first copied one. */
export interface ItemClipboard { readonly tracks: readonly { readonly track: string; readonly type: AnimationTrack['type']; readonly items: readonly TimedItem[] }[] }

export function copyItems(clip: AnimationClip, selection: ItemSelection): ItemClipboard | undefined {
  let first = Infinity;
  const picked = clip.tracks.flatMap(track => {
    const indexes = pickedOf(selection, track);
    if (!indexes?.size || track.type === 'behaviour' || track.type === 'sub') return [];
    const items = timedItems(track).filter((_, index) => indexes.has(index));
    first = Math.min(first, ...items.map(item => item.t));
    return [{ track: track.id, type: track.type, items }];
  });
  if (!picked.length) return undefined;
  return { tracks: picked.map(entry => ({ ...entry, items: entry.items.map(item => ({ ...structuredClone(item), t: round(item.t - first) })) })) };
}

/** Pastes copied items at `time`, on the tracks they came from (same id and type). */
export function pasteItems(clip: AnimationClip, clipboard: ItemClipboard, time: number): { clip: AnimationClip; selection: Map<string, Set<number>> } {
  const next = new Map<string, Set<number>>();
  const tracks = clip.tracks.map(track => {
    const entry = clipboard.tracks.find(item => item.track === track.id && item.type === track.type);
    if (!entry || track.locked) return track;
    const pasted = entry.items.filter(item => time + item.t <= clip.duration + SAME_TIME).map(item => ({ ...structuredClone(item), t: clampTime(time + item.t, clip.duration) }));
    if (!pasted.length) return track;
    const kept = timedItems(track).filter(item => !pasted.some(other => Math.abs(other.t - item.t) < SAME_TIME));
    const result = withItems(track, [...kept, ...pasted]);
    if (!result) return track;
    const times = new Set(pasted.map(item => item.t));
    next.set(track.id, new Set(timedItems(result).flatMap((item, index) => (times.has(item.t) ? [index] : []))));
    return result;
  });
  return { clip: { ...clip, tracks }, selection: next };
}

/** Changes the duration of a clip. `scale`: its content stretches with it; else it is cut at the new end. */
export function resizeClip(clip: AnimationClip, duration: number, scale: boolean): AnimationClip {
  const next = Math.max(0.05, Math.min(ANIMATION_LIMITS.duration, round(duration)));
  const factor = next / clip.duration;
  const place = (time: number) => (scale ? round(time * factor) : time);
  const tracks = clip.tracks.flatMap((track): AnimationTrack[] => {
    if (track.type === 'behaviour') {
      const start = Math.min(place(track.start), next);
      const end = track.end === undefined ? undefined : Math.min(place(track.end), next);
      return [{ ...track, start, ...(end !== undefined ? { end: Math.max(start, end) } : {}) }];
    }
    if (track.type === 'sub') return [{ ...track, at: Math.min(place(track.at), next) }];
    const items = timedItems(track).map(item => ({ ...item, t: place(item.t) })).filter(item => item.t <= next + SAME_TIME).map(item => ({ ...item, t: Math.min(item.t, next) }));
    const unique = items.filter((item, index) => items.findIndex(other => Math.abs(other.t - item.t) < SAME_TIME) === index);
    const result = withItems(track, unique);
    return result ? [result] : [];
  });
  const markers = clip.markers?.map(marker => ({ ...marker, t: place(marker.t) })).filter(marker => marker.t <= next);
  return { ...clip, duration: next, phase: Math.min(clip.phase, next), tracks, ...(markers?.length ? { markers } : { markers: undefined }) };
}

/** Time of the nearest item, marker or end of the clip on the given side of `time` (transport « clé suivante »). */
export function neighbourTime(clip: AnimationClip, time: number, direction: -1 | 1): number {
  const stops = [0, clip.duration, ...(clip.markers ?? []).map(marker => marker.t), ...clip.tracks.flatMap(track => timedItems(track).map(item => item.t))];
  let best: number | undefined;
  for (const stop of stops) {
    if (direction > 0 ? stop <= time + SAME_TIME : stop >= time - SAME_TIME) continue;
    if (best === undefined || (direction > 0 ? stop < best : stop > best)) best = stop;
  }
  return best ?? time;
}

// ---- Entities ---------------------------------------------------------------------------------

/** Tracks, events and cameras that name the entity: `clip / track` for each, to warn before a deletion. */
export function entityUsage(animations: Animations | undefined, entity: string): { clip: string; track: string; label: string }[] {
  const found: { clip: string; track: string; label: string }[] = [];
  for (const clip of animations?.clips ?? []) {
    for (const track of clip.tracks) {
      const named = ((track.type === 'keys' || track.type === 'behaviour') && track.targets.includes(entity)) ||
        (track.type === 'events' && track.events.some(event => event.do === 'wait' && event.signal === entity)) ||
        (track.type === 'robot' && track.actions.some(action => action.do === 'interact' && action.entity === entity)) ||
        (track.type === 'camera' && track.shots.some(shot => shot.view && (shot.view.follow === entity || shot.view.ride === entity)));
      if (named) found.push({ clip: clip.id, track: track.id, label: `${clip.label} › ${trackTitle(track)}` });
    }
  }
  for (const camera of animations?.cameras ?? []) if (camera.follow === entity || camera.ride === entity) found.push({ clip: '', track: camera.id, label: `Caméra « ${camera.label} »` });
  return found;
}

/**
 * Takes deleted entities out of the animations: targets, waits on their signal, robot
 * interactions, camera follows. A track left without target or item is deleted. A camera that rode
 * with a deleted entity stays where it was, `placeOf` telling where that entity stood.
 */
export function removeEntityReferences(animations: Animations, gone: ReadonlySet<string>, placeOf: (id: string) => readonly number[] | undefined = () => undefined): Animations {
  const freed = <V extends CameraView>(view: V): V => freeView(view, id => gone.has(id), placeOf);
  const clips = animations.clips.map(clip => {
    const tracks = clip.tracks.flatMap((track): AnimationTrack[] => {
      if (track.type === 'keys' || track.type === 'behaviour') {
        if (!track.targets.some(target => gone.has(target))) return [track];
        const targets = track.targets.filter(target => !gone.has(target));
        return targets.length ? [{ ...track, targets }] : [];
      }
      if (track.type === 'events') {
        const events = track.events.filter(event => !(event.do === 'wait' && gone.has(event.signal)));
        return events.length === track.events.length ? [track] : events.length ? [{ ...track, events }] : [];
      }
      if (track.type === 'robot') {
        const actions = track.actions.filter(action => !(action.do === 'interact' && gone.has(action.entity)));
        return actions.length === track.actions.length ? [track] : actions.length ? [{ ...track, actions }] : [];
      }
      if (track.type === 'camera') {
        const shots = track.shots.map(shot => (shot.view && freed(shot.view) !== shot.view ? { ...shot, view: freed(shot.view) } : shot));
        return shots.every((shot, index) => shot === track.shots[index]) ? [track] : [{ ...track, shots }];
      }
      return [track];
    });
    return tracks.length === clip.tracks.length && tracks.every((track, index) => track === clip.tracks[index]) ? clip : { ...clip, tracks };
  });
  const cameras = animations.cameras.map(freed);
  // The rest (gestures of R-01) goes through unchanged.
  return { ...animations, clips, cameras };
}

/** A view without what is no longer there: it looks at its own target, and stands where its carrier left it. */
function freeView<V extends CameraView>(view: V, gone: (id: string) => boolean, placeOf: (id: string) => readonly number[] | undefined): V {
  const { follow, ride } = view;
  const lostAim = follow !== undefined && gone(follow);
  const lostRide = ride !== undefined && gone(ride);
  if (!lostAim && !lostRide) return view;
  const next = { ...view };
  if (lostAim) delete next.follow;
  if (lostRide) {
    const { position, target } = placeView({ ...view, follow: undefined }, placeOf, { position: [0, 0, 0], target: [0, 0, 0] });
    next.position = position;
    next.target = target;
    delete next.ride;
  }
  return next;
}

/** Gives the tracks of one entity to another (« réattribuer » before deleting, or after replacing an object). */
export function reassignEntity(animations: Animations, from: string, to: string): Animations {
  const swap = (id: string) => (id === from ? to : id);
  const swapView = <V extends CameraView>(view: V): V => (view.follow === from || view.ride === from ? { ...view, ...(view.follow === from ? { follow: to } : {}), ...(view.ride === from ? { ride: to } : {}) } : view);
  const clips = animations.clips.map(clip => ({
    ...clip,
    tracks: clip.tracks.map((track): AnimationTrack => {
      if (track.type === 'keys' || track.type === 'behaviour') return track.targets.includes(from) ? { ...track, targets: [...new Set(track.targets.map(swap))] } : track;
      if (track.type === 'events') return { ...track, events: track.events.map(event => (event.do === 'wait' && event.signal === from ? { ...event, signal: to } : event)) };
      if (track.type === 'robot') return { ...track, actions: track.actions.map(action => ((action.do === 'interact' || action.do === 'jacket-take' || action.do === 'jacket-tug') && action.entity === from ? { ...action, entity: to } : action.do === 'jacket-drop' && action.into === from ? { ...action, into: to } : action)) };
      if (track.type === 'camera') return { ...track, shots: track.shots.map(shot => (shot.view ? { ...shot, view: swapView(shot.view) } : shot)) };
      return track;
    }),
  }));
  return { ...animations, clips, cameras: animations.cameras.map(swapView) };
}

/**
 * A copy of a clip for other entities (a duplicated machine, a prefab placed again): `mapping`
 * gives, for each entity the clip names, its counterpart. Entities without counterpart keep theirs.
 */
export function retargetClip(animations: Animations, id: string, mapping: ReadonlyMap<string, string>, label?: string): { animations: Animations; id: string } | undefined {
  const copied = duplicateClip(animations, id);
  if (!copied) return undefined;
  let next = copied.animations;
  for (const [from, to] of mapping) {
    const only = { clips: next.clips.filter(clip => clip.id === copied.id), cameras: [] as AnimationCamera[] };
    const swapped = reassignEntity(only, from, to).clips[0]!;
    next = { ...next, clips: next.clips.map(clip => (clip.id === copied.id ? swapped : clip)) };
  }
  if (label) next = updateClip(next, copied.id, clip => ({ ...clip, label: label.slice(0, 60) }));
  return { animations: next, id: copied.id };
}

// ---- Poses ------------------------------------------------------------------------------------

/** Values held for entities, by property: a pose set in the 3D view and not keyed yet. */
export type Pose = ReadonlyMap<string, ReadonlyMap<PropertyId, AnimationValue>>;

/** The keys track of a clip that a pose of `entity` is written to: unlocked, the one of this entity alone first. */
export function poseTrack(clip: AnimationClip, entity: string, property: PropertyId) {
  let shared: Extract<AnimationTrack, { type: 'keys' }> | undefined;
  for (const track of clip.tracks) {
    if (track.type !== 'keys' || track.property !== property || track.locked || track.part !== undefined || !track.targets.includes(entity)) continue;
    if (track.targets.length === 1) return track;
    shared ??= track;
  }
  return shared;
}

/**
 * Writes a pose into a clip as keys at `time`. A property that had no track gets one; when the
 * pose is not at the start of the clip, that track also starts from the resting value, so the
 * object moves from where it stands to the pose. Returns undefined when the clip has no room
 * for another track.
 */
export function keyPose(clip: AnimationClip, pose: Pose, time: number): AnimationClip | undefined {
  let next = clip;
  const t = clampTime(time, clip.duration);
  for (const [entity, values] of pose) {
    for (const [property, value] of values) {
      const track = poseTrack(next, entity, property);
      if (track) next = updateTrack(next, track.id, item => (item.type === 'keys' ? setKey(item, t, value) : item));
      else {
        if (next.tracks.length >= ANIMATION_LIMITS.tracks) return undefined;
        const stored = (typeof value === 'object' ? [...value] : value) as Extract<AnimationTrack, { type: 'keys' }>['keys'][number]['v'];
        const neutral = properties[property].neutral;
        const rest = (typeof neutral === 'object' ? [...neutral] : neutral) as typeof stored;
        next = addTrack(next, {
          id: trackId(next, `${entity}-${property.split('.').pop()!}`), type: 'keys', enabled: true, targets: [entity], property,
          keys: t > SAME_TIME ? [{ t: 0, v: rest }, { t, v: stored }] : [{ t: 0, v: stored }],
        });
      }
    }
  }
  return next;
}

/** The unlocked track of the clip that moves part `part` of entity `entity`'s model (« Pièce articulée »). */
export function partTrack(clip: AnimationClip, entity: string, part: string) {
  let shared: Extract<AnimationTrack, { type: 'keys' }> | undefined;
  for (const track of clip.tracks) {
    if (track.type !== 'keys' || track.property !== 'model.part' || track.locked || track.part !== part || !track.targets.includes(entity)) continue;
    if (track.targets.length === 1) return track;
    shared ??= track;
  }
  return shared;
}

/**
 * Curseurs d'articulations (lot AR-3, docs/105): keys at `time` the share (0..1) of each named part
 * of an entity's model, on the track of that part (made when missing, from its rest at 0 s, as
 * `keyPose` does), in `group` when given (the model's name). Undefined when the clip has no room left for a new track.
 */
export function keyModelParts(clip: AnimationClip, entity: string, shares: ReadonlyMap<string, number>, time: number, group?: string, joints?: ReadonlyMap<string, { readonly rest: number; readonly title: string }>): AnimationClip | undefined {
  let next = clip;
  const t = clampTime(time, clip.duration);
  for (const [part, raw] of shares) {
    const share = Math.round(Math.min(1, Math.max(0, raw)) * 1000) / 1000;
    const track = partTrack(next, entity, part);
    if (track) next = updateTrack(next, track.id, item => (item.type === 'keys' ? setKey(item, t, share) : item));
    else {
      if (next.tracks.length >= ANIMATION_LIMITS.tracks) return undefined;
      next = addTrack(next, {
        id: trackId(next, `${entity}-${part}`), type: 'keys', enabled: true, targets: [entity], property: 'model.part', part,
        // The joints of one model sit together in the timeline, folded under its name (ANIMER-3).
        ...(group ? { group: group.slice(0, 40) } : {}), ...(joints?.has(part) ? { label: joints.get(part)!.title } : {}),
        keys: t > SAME_TIME ? [{ t: 0, v: Math.round((joints?.get(part)?.rest ?? 0) * 1000) / 1000 }, { t, v: share }] : [{ t: 0, v: share }],
      });
    }
  }
  return next;
}

/** Keys of one joint: seconds from the start of the gesture, share of its travel. */
export interface PartKeys { readonly part: string; /** Name of its track. */ readonly title?: string; /** How each key is reached; absent: straight. */ readonly ease?: 'smoothstep'; readonly keys: readonly (readonly [t: number, share: number])[] }

/**
 * Lays a gesture ready made (lot CLERK-2) at `time`: its keys take the place of those the joints of
 * the entity had meanwhile, and the clip grows to hold it. Undefined when the clip has no room for it.
 */
export function layParts(clip: AnimationClip, entity: string, gesture: readonly PartKeys[], seconds: number, time: number, group?: string): AnimationClip | undefined {
  const start = round(time), end = round(start + seconds);
  if (end > ANIMATION_LIMITS.duration) return undefined;
  let next: AnimationClip = clip.duration < end ? { ...clip, duration: end } : clip;
  for (const { part, title, ease, keys } of gesture) {
    const laid = keys.map(([t, v]) => ({ t: round(start + t), v, ...(ease ? { ease } : {}) }));
    const track = partTrack(next, entity, part);
    if (track) {
      const kept = track.keys.filter(key => key.t < start - SAME_TIME || key.t > end + SAME_TIME);
      if (kept.length + laid.length > ANIMATION_LIMITS.keys) return undefined;
      // One key alone holds during the whole gesture.
      const held = laid.length === 1 && kept.length ? [laid[0]!, { t: end, v: laid[0]!.v }] : laid;
      next = updateTrack(next, track.id, item => (item.type === 'keys' ? { ...item, keys: [...kept, ...held].sort((a, b) => a.t - b.t) } : item));
      continue;
    }
    if (next.tracks.length >= ANIMATION_LIMITS.tracks) return undefined;
    next = addTrack(next, { id: trackId(next, `${entity}-${part}`), type: 'keys', enabled: true, targets: [entity], property: 'model.part', part, ...(title ? { label: title } : {}), ...(group ? { group: group.slice(0, 40) } : {}), keys: laid });
  }
  return next;
}

// ---- Collective settings ------------------------------------------------------------------------

/** Sets how the targets of the given tracks are shifted in time (a row of lamps, a chase). */
export function setStagger(clip: AnimationClip, tracks: ReadonlySet<string>, stagger: Stagger | undefined): AnimationClip {
  return {
    ...clip,
    tracks: clip.tracks.map(track => {
      if (!tracks.has(track.id) || (track.type !== 'keys' && track.type !== 'behaviour') || track.locked) return track;
      const rest = { ...track };
      delete rest.stagger;
      return stagger && stagger.step > 0 ? { ...rest, stagger } : rest;
    }),
  };
}

/** Adds or removes entities among the targets of a track (never leaving it empty). */
export function setTargets(clip: AnimationClip, track: string, targets: readonly string[]): AnimationClip {
  const unique = [...new Set(targets)].slice(0, ANIMATION_LIMITS.targets);
  if (!unique.length) return clip;
  return updateTrack(clip, track, item => (item.type === 'keys' || item.type === 'behaviour' ? { ...item, targets: unique } : item));
}

// ---- Library ------------------------------------------------------------------------------------

/**
 * The chosen clips (all when none is given) with the cameras, the clips and the gestures of R-01
 * they need, as an exchange file. `gestures` adds gestures by id (a gesture exported alone); a
 * whole room's export (no `ids`) carries all its gestures.
 */
export function exportLibrary(animations: Animations | undefined, ids?: readonly string[], gestures: readonly string[] = []): AnimationLibrary {
  const all = animations?.clips ?? [];
  const wanted = new Set(ids ?? all.map(clip => clip.id));
  // A clip brings the clips it plays or waits for.
  for (let grown = true; grown;) {
    grown = false;
    for (const clip of all) {
      if (!wanted.has(clip.id)) continue;
      for (const track of clip.tracks) {
        const named = track.type === 'sub' ? [track.clip] : track.type === 'events' ? track.events.flatMap(event => ('clip' in event ? [event.clip] : [])) : [];
        for (const id of named) if (!wanted.has(id) && all.some(other => other.id === id)) { wanted.add(id); grown = true; }
      }
    }
  }
  const clips = all.filter(clip => wanted.has(clip.id));
  const used = new Set(clips.flatMap(clip => clip.tracks.flatMap(track => (track.type === 'camera' ? track.shots.map(shot => shot.camera) : []))));
  const played = new Set([...gestures, ...clips.flatMap(clip => clip.tracks.flatMap(track => (track.type === 'robot' ? track.actions.flatMap(action => (action.do === 'gesture' ? [action.gesture] : [])) : [])))]);
  const carried = (animations?.gestures ?? []).filter(gesture => ids === undefined || played.has(gesture.id));
  return {
    kind: 'agi-r-animations', version: ANIMATION_LIBRARY_VERSION, clips: structuredClone(clips),
    cameras: structuredClone((animations?.cameras ?? []).filter(camera => used.has(camera.id))),
    gestures: structuredClone(carried),
  };
}

export interface ImportReport { readonly clips: string[]; readonly cameras: string[]; readonly gestures: string[]; readonly dropped: string[]; readonly retargeted: number }

/**
 * Adds the clips and cameras of a library to a room. Ids already taken are renamed (references
 * follow). A target the room does not have is replaced by `fallback` (the Studio's selection)
 * when given; otherwise the track is dropped and reported.
 */
export function importLibrary(animations: Animations | undefined, library: AnimationLibrary, known: ReadonlySet<string>, fallback: readonly string[] = []): { animations: Animations; report: ImportReport } {
  const current = animations ?? EMPTY_ANIMATIONS;
  const clipIds = new Set(current.clips.map(clip => clip.id));
  const cameraIds = new Set(current.cameras.map(camera => camera.id));
  const clipNames = new Map<string, string>();
  const cameraNames = new Map<string, string>();
  for (const clip of library.clips) {
    const id = freshId(clip.id, clipIds);
    clipIds.add(id);
    clipNames.set(clip.id, id);
  }
  for (const camera of library.cameras) {
    const id = freshId(camera.id, cameraIds, 'camera');
    cameraIds.add(id);
    cameraNames.set(camera.id, id);
  }
  const dropped: string[] = [];
  // Gestures of R-01: renamed when taken, never more than a room holds (the rest is reported).
  const gestureIds = new Set((current.gestures ?? []).map(gesture => gesture.id));
  const gestureNames = new Map<string, string>();
  const gestures: RobotGesture[] = [];
  for (const gesture of library.gestures) {
    if ((current.gestures?.length ?? 0) + gestures.length >= GESTURE_LIMITS.gestures) {
      dropped.push(`geste « ${gesture.label} » (le niveau a déjà ${GESTURE_LIMITS.gestures} gestes)`);
      continue;
    }
    const id = gestureIdOf(gesture.id, gestureIds);
    gestureIds.add(id);
    gestureNames.set(gesture.id, id);
    gestures.push({ ...structuredClone(gesture), id });
  }
  let retargeted = 0;
  const absent = (id: string) => id !== 'robot' && !known.has(id);
  // Riding something this room does not have: the same place around R-01 rather than around the origin.
  const imported = <V extends CameraView>(view: V): V => freeView(view.ride !== undefined && absent(view.ride) ? { ...view, ride: 'robot' } : view, absent, () => undefined);
  const substitutes = fallback.filter(id => known.has(id));
  const clips = library.clips.map(clip => {
    const tracks = clip.tracks.flatMap((track): AnimationTrack[] => {
      const drop = (why: string) => { dropped.push(`${clip.label} › ${trackTitle(track)} (${why})`); return []; };
      if (track.type === 'keys' || track.type === 'behaviour') {
        const present = track.targets.filter(target => known.has(target));
        if (present.length === track.targets.length) return [track];
        if (present.length) return [{ ...track, targets: present }];
        if (!substitutes.length) return drop('cible absente du niveau');
        retargeted++;
        return [{ ...track, targets: substitutes.slice(0, ANIMATION_LIMITS.targets) }];
      }
      if (track.type === 'sub') return clipNames.has(track.clip) ? [{ ...track, clip: clipNames.get(track.clip)! }] : drop('animation absente du fichier');
      if (track.type === 'camera') {
        const shots = track.shots.filter(shot => cameraNames.has(shot.camera)).map(shot => ({ ...shot, camera: cameraNames.get(shot.camera)!, ...(shot.view ? { view: imported(shot.view) } : {}) }));
        return shots.length ? [{ ...track, shots }] : drop('caméra absente du fichier');
      }
      if (track.type === 'events') {
        const events = track.events.flatMap((event): AnimationEvent[] => {
          if ('clip' in event) return clipNames.has(event.clip) ? [{ ...event, clip: clipNames.get(event.clip)! }] : [];
          if (event.do === 'wait') return known.has(event.signal) ? [event] : [];
          return [event];
        });
        return events.length ? [{ ...track, events }] : drop('références absentes');
      }
      if (track.type === 'robot') {
        // A gesture comes from the file (renamed with it) or is already in the room under its id.
        const actions = track.actions.flatMap((action): RobotAction[] => {
          if (action.do === 'interact') return known.has(action.entity) ? [action] : [];
          if (action.do !== 'gesture') return [action];
          const named = gestureNames.get(action.gesture);
          if (named) return [{ ...action, gesture: named }];
          return library.gestures.every(gesture => gesture.id !== action.gesture) && current.gestures?.some(gesture => gesture.id === action.gesture) ? [action] : [];
        });
        if (actions.length < track.actions.length) dropped.push(`${clip.label} › ${trackTitle(track)} : ${track.actions.length - actions.length} action(s) sans objet ou sans geste ici`);
        return actions.length ? [{ ...track, actions }] : [];
      }
      return [track];
    });
    // An imported clip never starts by itself: the author decides.
    return { ...clip, id: clipNames.get(clip.id)!, tracks, autoplay: false };
  });
  const cameras = library.cameras.map(camera => ({ ...imported(camera), id: cameraNames.get(camera.id)! }));
  return {
    animations: { ...current, clips: [...current.clips, ...clips], cameras: [...current.cameras, ...cameras], ...(gestures.length ? { gestures: [...(current.gestures ?? []), ...gestures] } : {}) },
    report: { clips: clips.map(clip => clip.id), cameras: cameras.map(camera => camera.id), gestures: gestures.map(gesture => gesture.id), dropped, retargeted },
  };
}

// ---- Cameras ------------------------------------------------------------------------------------

export function addCamera(animations: Animations | undefined, camera: Omit<AnimationCamera, 'id'>): { animations: Animations; id: string } {
  const current = animations ?? EMPTY_ANIMATIONS;
  const id = freshId(camera.label, current.cameras.map(item => item.id), 'camera');
  return { animations: { ...current, cameras: [...current.cameras, { ...camera, id }] }, id };
}

export function updateCamera(animations: Animations, id: string, change: (camera: AnimationCamera) => AnimationCamera): Animations {
  return { ...animations, cameras: animations.cameras.map(camera => (camera.id === id ? change(camera) : camera)) };
}

/** Deletes a camera and the shots that used it (a camera track left without shot goes too). */
export function removeCamera(animations: Animations, id: string): Animations {
  const clips = animations.clips.map(clip => ({
    ...clip,
    tracks: clip.tracks.flatMap((track): AnimationTrack[] => {
      if (track.type !== 'camera') return [track];
      const shots = track.shots.filter(shot => shot.camera !== id);
      return shots.length === track.shots.length ? [track] : shots.length ? [{ ...track, shots }] : [];
    }),
  }));
  return { ...animations, clips, cameras: animations.cameras.filter(camera => camera.id !== id) };
}

/**
 * A key of a keys track with one component of its value set from the curves (docs/39 § 10.5):
 * `value` taken to the property's step (`fine`: a tenth of it) and within its bounds. A number
 * value has the one component 0; a vector, one per axis. Booleans and colours are not drawn as
 * curves: such a key comes back as it was. Time and arrival stay. Pure.
 */
export function setKeyComponent<K extends { readonly v: AnimationValue }>(key: K, property: PropertyId, component: number, value: number, fine = false): K {
  const { min = -Infinity, max = Infinity, step: base = 0.01 } = properties[property];
  const step = fine ? base / 10 : base;
  // Not a number (a pointer gone wild): nothing changes.
  if (!Number.isFinite(value)) return key;
  const stepped = Math.round(value / step) * step;
  const next = Math.round(Math.min(max, Math.max(min, stepped)) * 1e6) / 1e6 || 0;
  if (typeof key.v === 'number') return component === 0 ? { ...key, v: next } : key;
  if (Array.isArray(key.v) && component >= 0 && component < key.v.length) {
    const v = [...key.v];
    v[component] = next;
    return { ...key, v };
  }
  return key;
}
