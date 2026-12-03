/**
 * Small authoring helpers shared by the reference scenes of the animation workshop (docs/39):
 * they only shorten plain room data. Nothing here is read by the runtime.
 */
export type V3 = [number, number, number];
type More = Record<string, unknown>;

export const part = (id: string, label: string, position: V3, size: V3, color: string, solid = false, more: More = {}) =>
  ({ id, label, position, size, color, solid, ...more });

export const device = (id: string, label: string, position: V3, size: V3, color: string, mechanism: More, solid = false, more: More = {}) =>
  part(id, label, position, size, color, solid, { mechanism, ...more });

/** A logic block, backstage: it computes, the player never sees it (it has no visual role here). */
export const block = (id: string, label: string, position: V3, mechanism: More) =>
  device(id, label, position, [0.05, 0.02, 0.05], '#444444', mechanism, false, { backstage: true });

export const toggle = (id: string, label: string, position: V3, color = '#e0a23c') =>
  device(id, label, position, [0.2, 0.2, 0.2], color, { type: 'switch', initial: false });

export const lamp = (id: string, label: string, position: V3, color = '#7ee0a1') =>
  device(id, label, position, [0.16, 0.14, 0.16], color, { type: 'lamp' });

export const clip = (id: string, label: string, duration: number, tracks: unknown[], more: More = {}) =>
  ({ id, label, duration, tracks, ...more });

export type Key = readonly [time: number, value: unknown, ease?: string];

export const keys = (id: string, targets: string | readonly string[], property: string, values: readonly Key[], more: More = {}) =>
  ({ id, type: 'keys', targets: [targets].flat(), property, keys: values.map(([t, v, ease]) => ({ t, v, ...(ease ? { ease } : {}) })), ...more });

export const behave = (id: string, targets: string | readonly string[], property: string, behaviour: string, params: More = {}, more: More = {}) =>
  ({ id, type: 'behaviour', targets: [targets].flat(), property, behaviour, params, ...more });

export const channel = (id: string, name: string, kind: 'boolean' | 'number', values: readonly Key[]) =>
  ({ id, type: 'signal', channel: name, kind, keys: values.map(([t, v, ease]) => ({ t, v, ...(ease ? { ease } : {}) })) });

export const events = (id: string, list: More[]) => ({ id, type: 'events', events: list });

export const link = (from: string, to: string, input = 'in') => ({ from, to, input });
