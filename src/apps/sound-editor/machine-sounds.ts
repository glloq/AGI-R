import { audioContext, wake } from '../../audio/context';
import { ZZFX_RATE, zzfxSamples } from '../../audio/zzfx';
import type { Cue, VariantId } from '../../audio/cues';
import type { Entity, Room } from '../../content/room';
import { button, el, field } from '../dom';
import {
  defaultControls, INDUSTRIAL_FAMILIES, INDUSTRIAL_FAMILY_IDS, industrialPhases, PHASE_LABELS, PHASES,
  type ControlValue, type IndustrialFamily, type Phase, type Phases,
} from './industrial';
import { compactParams } from './zzfx-presets';
import { drawWave } from './zzfx-designer';

/**
 * « Son de machine » (chantier audio v2, A5): a family and its few controls give the three phases
 * of an object's mechanism, heard while they are tuned, then saved as three ZzFX sounds of the
 * bank and linked to the object's `soundEvents` (start when it turns on, run while it runs, stop
 * when it turns off; a conveyor's follow its belt's speed). Lab only.
 */
export interface MachineHost {
  readonly dialog: HTMLDialogElement;
  readonly room: () => Room | undefined;
  readonly commit: (room: Room) => boolean;
  /** The loudness of the tries (the atelier's listening level, 0 to 1). */
  readonly level: () => number;
}

/** The family a machine's mechanism suggests first. */
export function familyFor(entity: Entity): IndustrialFamily {
  switch (entity.mechanism?.type) {
    case 'conveyor': return 'convoyeur';
    case 'slider': case 'door': case 'elevator': return 'verin';
    case 'switch': case 'lever': case 'timed-button': case 'light': return 'relais';
    case 'plate': case 'weight-plate': return 'impact';
    default: return 'moteur';
  }
}

/** The cue each phase stands for where the bank needs one (its priority, its fallback). */
const PHASE_BASE: Readonly<Record<Phase, Cue>> = { start: 'door-open', run: 'lift', stop: 'door-close' };

let stopTry: (() => void) | undefined;

/** Plays a phase once (start, stop) or 3 s looped (run), in place of the previous try. */
function tryPhase(params: readonly number[], looped: boolean, gain: number) {
  stopTry?.();
  const context = audioContext();
  if (!context) return;
  wake(context);
  const data = zzfxSamples(params, 1, ZZFX_RATE);
  const buffer = context.createBuffer(1, Math.max(1, data.length), ZZFX_RATE);
  buffer.getChannelData(0).set(data);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = looped;
  if (looped && buffer.length > 20) { source.loopStart = 10 / ZZFX_RATE; source.loopEnd = buffer.duration; }
  const level = context.createGain();
  level.gain.value = gain;
  source.connect(level).connect(context.destination);
  const end = () => { try { source.stop(); } catch { /* already stopped */ } source.disconnect(); level.disconnect(); if (stopTry === end) stopTry = undefined; };
  source.onended = end;
  source.start();
  if (looped) source.stop(context.currentTime + 3);
  stopTry = end;
}

/** Opens the dialog for `entity`; `adjust` opens a saved phase in the ZzFX designer. */
export function openMachineSounds(host: MachineHost, entity: Entity, adjust?: (id: VariantId) => void) {
  const { dialog } = host;
  let family = familyFor(entity);
  let values: Record<string, ControlValue> = defaultControls(family);
  let phases: Phases = industrialPhases(family, values);
  const familySelect = el('select', {}, ...INDUSTRIAL_FAMILY_IDS.map(id => el('option', { value: id, selected: id === family }, INDUSTRIAL_FAMILIES[id].label)));
  familySelect.dataset.machineFamily = '';
  const hint = el('p', { className: 'sound-source-type' });
  const controls = el('div', { className: 'machine-controls' });
  const rows = el('div', { className: 'machine-phases' });

  const renderPhases = () => {
    rows.replaceChildren(...PHASES.flatMap(phase => {
      const params = phases[phase];
      if (!params) return [];
      const canvas = el('canvas', { width: 220, height: 48 });
      drawWave(canvas, zzfxSamples(params, 1, ZZFX_RATE), params);
      const listen = button(phase === 'run' ? 'Écouter 3 s' : 'Écouter', () => tryPhase(params, phase === 'run', host.level()));
      listen.dataset.machineListen = phase;
      const row = el('div', { className: 'machine-phase' }, el('strong', {}, PHASE_LABELS[phase]), canvas, listen);
      row.dataset.machinePhase = phase;
      return [row];
    }));
  };
  const renderControls = () => {
    hint.textContent = INDUSTRIAL_FAMILIES[family].hint;
    controls.replaceChildren(...INDUSTRIAL_FAMILIES[family].controls.map(control => {
      if (control.kind === 'choice') {
        const select = el('select', {}, ...control.options.map(([value, label]) => el('option', { value, selected: value === values[control.key] }, label)));
        select.dataset.machineControl = control.key;
        select.onchange = () => { values[control.key] = select.value; changed(); };
        return field(control.label, select);
      }
      const input = el('input', { type: 'range', min: '0', max: '100', value: String(Math.round(Number(values[control.key]) * 100)) });
      input.dataset.machineControl = control.key;
      input.onchange = () => { values[control.key] = input.valueAsNumber / 100; changed(); };
      return el('div', { className: 'machine-range' }, field(control.label, input), el('span', { className: 'machine-ends', ariaHidden: 'true' }, `${control.low} · ${control.high}`));
    }));
  };
  const changed = () => { phases = industrialPhases(family, values); renderPhases(); };
  familySelect.onchange = () => {
    family = familySelect.value as IndustrialFamily;
    values = defaultControls(family);
    renderControls();
    changed();
  };
  renderControls();
  renderPhases();

  const present = entity.soundEvents;
  const adjustRow = present && adjust ? el('p', { className: 'sound-source-type' }, 'Retoucher une phase enregistrée : ',
    ...PHASES.flatMap(phase => present[phase] ? [button(PHASE_LABELS[phase], () => adjust(present[phase]!))] : [])) : undefined;
  const remove = present ? button('Retirer les sons de machine', () => save(true)) : undefined;
  const form = el('form', { className: 'machine-form' },
    el('h2', {}, `Son de machine · ${entity.label ?? entity.id}`),
    field('Famille', familySelect), hint, controls, rows,
    ...(adjustRow ? [adjustRow] : []),
    el('div', { className: 'sound-recipe-actions' }, ...(remove ? [remove] : []), button('Annuler', () => dialog.close()), el('button', { type: 'submit' }, 'Enregistrer sur l’objet')));
  form.dataset.machineSounds = '';

  function save(clear = false) {
    const room = host.room();
    if (!room) return;
    const own = room.entities.find(item => item.id === entity.id);
    if (!own) return;
    const library: Record<string, unknown> = { ...room.settings?.soundLibrary };
    // The phases saved before go (their ids are kept for the new ones: a link elsewhere still holds).
    const before = own.soundEvents ?? {};
    const events: Partial<Record<Phase, VariantId>> = {};
    for (const phase of PHASES) {
      const old = before[phase];
      const params = clear ? undefined : phases[phase];
      if (!params) { if (old && !usedElsewhere(room, old, entity.id)) delete library[old]; continue; }
      const id: VariantId = old ?? `son-${crypto.randomUUID()}`;
      library[id] = { label: `${INDUSTRIAL_FAMILIES[family].label} · ${PHASE_LABELS[phase]}`, base: PHASE_BASE[phase], recipe: { pitch: 1, gain: 1 }, zzfx: compactParams(params) };
      events[phase] = id;
    }
    const next: Entity = { ...own };
    if (Object.keys(events).length) next.soundEvents = events;
    else delete (next as { soundEvents?: unknown }).soundEvents;
    const settings = { ...room.settings, soundLibrary: library as NonNullable<NonNullable<Room['settings']>['soundLibrary']> };
    if (host.commit({ ...room, settings, entities: room.entities.map(item => item.id === entity.id ? next : item) })) dialog.close();
  }
  form.onsubmit = event => { event.preventDefault(); save(); };
  dialog.onclose = () => stopTry?.();
  dialog.replaceChildren(form);
  dialog.showModal();
}

/** Whether another object or setting of the level plays the sound `id` (then it stays in the bank). */
function usedElsewhere(room: Room, id: VariantId, owner: string) {
  if (Object.values(room.settings?.actionSounds ?? {}).includes(id)) return true;
  if (Object.values(room.settings?.soundLibrary ?? {}).some(variant => variant?.parts?.some(part => part.ref === id))) return true;
  return room.entities.some(entity => (entity.id !== owner && Object.values(entity.soundEvents ?? {}).includes(id)) || Object.values(entity.soundCues ?? {}).includes(id));
}
