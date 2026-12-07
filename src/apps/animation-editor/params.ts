import type { BehaviourParam, ParamValue } from '../../content/animation/behaviours';
import { updateTrack } from '../../content/animation/edit';
import type { AnimationTrack } from '../../content/animation/schema';
import { el } from '../dom';
import { checkField, colorInput, numberField, selectField, vectorInput } from './fields';
import type { Workbench } from './workbench';

export type BehaviourTrack = Extract<AnimationTrack, { type: 'behaviour' }>;

/**
 * The field of one parameter of a behaviour, built from its declaration: the inspector and the
 * « Comportements » pane show the same control, and both write the track of the open clip.
 */
export function paramField(bench: Workbench, track: BehaviourTrack, param: BehaviourParam, locked: boolean): HTMLElement {
  const key = `param.${param.id}`;
  const value: ParamValue = track.params[param.id] ?? param.fallback;
  const set = (next: ParamValue) => bench.changeClip(clip => updateTrack(clip, track.id, item => (item.type === 'behaviour' ? { ...item, params: { ...item.params, [param.id]: (typeof next === 'object' ? [...next] : next) as number | boolean | string | number[] } } : item)));
  const title = param.description ?? '';
  switch (param.kind) {
    case 'number': {
      const field = numberField(key, param.label, typeof value === 'number' ? value : 0, { min: param.min, max: param.max, step: param.step, unit: param.unit, disabled: locked }, set);
      field.title = title;
      return field;
    }
    case 'toggle': return checkField(key, param.label, value === true, set, title, locked);
    case 'color': {
      const input = colorInput(key, typeof value === 'string' ? value : '#ffffff', set, locked);
      if (track.property === 'material.color') input.dataset.surfaceColor = '';
      return el('label', { className: 'anim-field', title }, el('span', {}, param.label), input);
    }
    case 'axis': case 'choice': return selectField(key, param.label, String(value), (param.options ?? []) as readonly (readonly [string, string])[], set, title, locked);
    case 'vec3': return el('label', { className: 'anim-field', title }, el('span', {}, param.unit ? `${param.label} (${param.unit})` : param.label),
      vectorInput(key, Array.isArray(value) ? value as number[] : [0, 0, 0], { min: param.min, max: param.max, step: param.step, disabled: locked }, set));
  }
}
