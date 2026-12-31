import {
  handlingOf, handlingRefusals, HANDLING_HELP, HANDLING_LABELS, handlings, handlingSummary, leftBehind, movedOtherwise, raisedOn, usualHandling, usualMass, withHandling, withRiders, type Handling,
} from '../content/handling';
import { canThrow } from '../content/hand-traits';
import { withPhysics } from '../content/physics-authoring';
import { PHYSICS_RANGES } from '../content/physics-materials';
import { HOLD_MAX } from '../content/robot-modes';
import type { Entity, Room } from '../content/room';
import { compoundBoxes } from './collision-geometry';
import { button, el, hint } from './dom';
import { GIVEN, withCapability } from './robot-settings';
import type { mountSandboxEditor } from './sandbox-editor';
import { selectionFields } from './selection-fields';

/** The pictures of the four choices (24 × 24, strokes): a block alone, pushed, held by its side, lifted by two hands. */
const PICTURES: Readonly<Record<Handling, string>> = {
  fixed: '<path d="M6 9h12v9H6z"/><path d="M4 21h16"/>',
  push: '<path d="M12 9h9v9h-9z"/><path d="M3 13.5h6M6.5 11 9 13.5 6.5 16"/><path d="M3 21h18"/>',
  drag: '<path d="M12 9h9v9h-9z"/><path d="M12 13.5H3M5.5 11 3 13.5 5.5 16"/><path d="M8.5 7.5 6 5M3 21h18"/>',
  carry: '<path d="M7 4h10v8H7z"/><path d="M3 11v4l4 2h10l4-2v-4"/><path d="M4 21h16"/>',
};

/** The object, or the selected object it stands on: a furnished desk is one thing for R-01. */
function outermost(entities: readonly Entity[], room: Room) {
  const chosen = new Set(entities.map(entity => entity.id));
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  return entities.filter(entity => {
    const seen = new Set([entity.id]);
    for (let up = entity.parent; up !== undefined && !seen.has(up); up = byId.get(up)?.parent) {
      if (chosen.has(up)) return false;
      seen.add(up);
    }
    return true;
  });
}

/**
 * « Porter, traîner, pousser » (PORTER-1, docs/193): the same four choices for every object that
 * R-01 may move, then only what the choice needs (its mass, how it is taken). One change of the
 * room, one undo step; the parts of a furnished piece follow the piece.
 */
export function mountHandlingPanel(section: HTMLDetailsElement, editor: ReturnType<typeof mountSandboxEditor>) {
  const body = section.querySelector<HTMLElement>('[data-handling-body]')!;
  const summary = section.querySelector<HTMLElement>('[data-handling-summary]')!;
  const { selection, apply, select, check } = selectionFields(editor, () => render(true));
  let shown = '';

  function render(force = false) {
    const room = editor.editing ? editor.document : undefined;
    const entities = room ? outermost(selection(), room).filter(entity => handlingRefusals(entity, room) && !(handlingOf(entity) === 'fixed' && movedOtherwise(entity, room))) : [];
    const active = entities[0];
    section.hidden = !active;
    if (!room || !active) {
      if (shown) body.replaceChildren();
      shown = '';
      summary.textContent = '';
      return;
    }
    const gripper = room.settings?.capabilities?.gripper;
    const left = leftBehind(room, active.id);
    const key = JSON.stringify([entities.map(entity => [entity.id, entity.size, entity.solid, entity.model, entity.mechanism?.type, entity.grippable, entity.hold, entity.physics, entity.mesh?.lock, entity.tilt, entity.route !== undefined]), gripper, left.length]);
    if (!force && key === shown) return;
    // The control in use keeps the focus: the sheet is drawn again under it.
    const used = body.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset : undefined;
    const focused = used && (['handling', 'handlingSetting', 'meshSetting'] as const).find(name => used[name] !== undefined);
    const again = focused && `[data-${focused.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}="${used[focused]}"]`;
    shown = key;
    const ids = new Set(entities.map(entity => entity.id));
    const now = handlingOf(active);
    const mixed = entities.some(entity => handlingOf(entity) !== now);
    const refusals = entities.map(entity => handlingRefusals(entity, room)!);
    const usual = usualHandling(active, room);

    const choose = (to: Handling) => apply((entity, current) => {
      if (!ids.has(entity.id)) return undefined;
      const boxes = to === 'fixed' && entity.mechanism?.type === 'push-block' ? compoundBoxes({ ...entity, solid: true, mechanism: undefined } as Entity) : undefined;
      return withHandling(entity, to, { raised: raisedOn(current.entities, entity), room: current, ...(boxes ? { boxes } : {}) });
    }, HANDLING_LABELS[to], (next, changed) => changed.reduce(withRiders, next));

    const tiles = el('div', { className: 'handling-tiles' }, ...handlings.map(id => {
      const refusal = refusals.every(refused => refused[id]) ? refusals[0]![id] : undefined;
      const tile = el('button', { type: 'button', title: refusal ?? HANDLING_HELP[id], disabled: refusal !== undefined });
      tile.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${PICTURES[id]}</svg>`;
      tile.append(el('span', {}, HANDLING_LABELS[id]));
      if (id === usual) tile.append(el('small', {}, 'conseillé'));
      tile.dataset.handling = id;
      tile.setAttribute('aria-pressed', String(!mixed && id === now));
      tile.onclick = () => choose(id);
      return tile;
    }));
    tiles.setAttribute('role', 'group');
    tiles.setAttribute('aria-label', 'Ce que R-01 fait de cet objet');
    const nodes: HTMLElement[] = [tiles];

    const why = refusals[0]!.carry ?? refusals[0]!.push;
    if (now === 'fixed' || mixed) nodes.push(hint(why ?? (mixed ? 'La sélection mélange plusieurs choix.' : HANDLING_HELP.fixed)));
    else {
      nodes.push(hint(HANDLING_HELP[now]));
      const [least, most] = PHYSICS_RANGES.mass;
      const several = entities.some(entity => entity.physics?.mass !== active.physics?.mass);
      const mass = el('input', { type: 'number', min: String(least), max: String(most), step: 'any', placeholder: several ? 'mixte' : `environ ${usualMass(active)}` });
      mass.value = several ? '' : String(active.physics?.mass ?? '');
      mass.dataset.handlingSetting = 'mass';
      mass.onchange = () => {
        const typed = mass.value.trim() === '' ? undefined : Number(mass.value);
        if (typed !== undefined && !Number.isFinite(typed)) return;
        apply(entity => (ids.has(entity.id) && handlingOf(entity) !== 'fixed' ? withPhysics(entity, { mass: typed === undefined ? undefined : Math.max(least, Math.min(most, typed)) }) : undefined), 'Masse');
      };
      const reading = hint(handlingSummary(active));
      reading.dataset.handlingReading = '';
      nodes.push(el('label', { title: 'Son poids décide quelle forme de R-01 y arrive, et à quelle vitesse. La matière et la glisse sont dans « Physique et collisions ».' }, 'Masse (kg)', mass), reading);
    }
    if (now === 'carry' && !mixed) {
      const how = (entity: Entity) => entity.hold?.how ?? 'auto';
      const small = entities.every(entity => Math.max(...entity.size) <= HOLD_MAX.one);
      const line = select('Prise', [['auto', 'Auto, selon la taille et la masse'], ...(small || how(active) === 'one' ? [['one', 'Une main'] as [string, string]] : []), ['both', 'Deux mains'], ['heavy', 'Lourd, au ras du sol']], how(active),
        value => apply(entity => {
          if (!ids.has(entity.id) || !entity.grippable) return undefined;
          const { hold, ...next } = entity;
          const { how: _how, ...rest } = hold ?? {};
          void _how;
          const kept = { ...rest, ...(value !== 'auto' ? { how: value } : {}) };
          return (Object.keys(kept).length ? { ...next, hold: kept } : next) as Entity;
        }, 'Prise'), entities.some(entity => how(entity) !== how(active)));
      line.querySelector('select')!.dataset.handlingSetting = 'how';
      nodes.push(line);
      const thrown = check('Se lance (G maintenu)', 'R-01 le lance là où regarde sa tête, à la force choisie. Tombé dans une fosse, il revient où il était.', entities, canThrow,
        on => apply(entity => {
          if (!ids.has(entity.id) || !entity.grippable) return undefined;
          const { hold, ...next } = entity;
          const { throw: _throw, ...rest } = hold ?? {};
          void _throw;
          const kept = { ...rest, ...(on === canThrow(next) ? {} : { throw: on }) };
          return (Object.keys(kept).length ? { ...next, hold: kept } : next) as Entity;
        }, 'Se lance'), 'throw');
      nodes.push(thrown);
    }
    if (now !== 'fixed' && left.length) nodes.push(hint(`Reste sur place quand R-01 le bouge : ${left.map(entity => `« ${entity.label} »`).join(', ')}.`));
    if ((now === 'carry' || now === 'drag') && gripper === 'off') {
      const give = button(GIVEN.gripper.label, () => { if (editor.document && editor.commit(withCapability(editor.document, 'gripper'))) editor.report(GIVEN.gripper.done); }, 'R-01 n’a pas de pince dans ce niveau : sans elle, il ne peut ni porter ni traîner.');
      give.dataset.handlingGripper = '';
      nodes.push(give);
    }
    body.replaceChildren(...nodes);
    if (again) body.querySelector<HTMLElement>(again)?.focus({ preventScroll: true });
    summary.textContent = mixed ? '· mélangé' : `· ${HANDLING_LABELS[now]}`;
  }

  const stop = editor.onChange(() => render());
  render(true);
  return { dispose: stop };
}
