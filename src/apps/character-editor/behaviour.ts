import { characterOf } from '../../content/characters';
import type { MomentMode } from '../../content/clerk-moments';
import { mechanismFields, type Field } from '../../content/mechanism-fields';
import { mobileRobot } from '../../content/mobile-robots';
import type { Entity, Room } from '../../content/room';
import { behaviourMomentsSection, shotMomentsSection } from '../character-moments';
import { puppetGesturesSection } from '../clerk-panel';
import { companionSection } from '../companion-panel';
import { el } from '../dom';
import { courierFold } from '../platform-panel';
import { slimeSection } from '../slime-panel';

/*
 * « Comportement » of « Personnages » (docs/238 § 2): how a character behaves by itself and what it plays
 * at each moment. The very sections of the inspector of « Construire », less what places it in the level
 * (its patrol, its route, the crate it carries, the doors it opens).
 */
export interface BehaviourHost {
  update(id: string, change: (entity: Entity) => Entity, sliding?: boolean): void;
  edit(change: (room: Room) => Room): void;
  /** Opens one of its animations here. */
  open(clip: string): void;
}

/** One figure, tick or text of its mechanism (CLERK, the Z-PET). */
function fieldRow(entity: Entity, key: string, field: Field, host: BehaviourHost): HTMLElement | undefined {
  if (field.kind !== 'number' && field.kind !== 'toggle' && field.kind !== 'text') return undefined;
  const now = (entity.mechanism as unknown as Record<string, unknown>)[key];
  const write = (value: unknown, sliding = false) => host.update(entity.id, item => {
    const { [key]: _old, ...rest } = item.mechanism as unknown as Record<string, unknown>;
    void _old;
    return { ...item, mechanism: (value === undefined ? rest : { ...rest, [key]: value }) as unknown as NonNullable<Entity['mechanism']> };
  }, sliding);
  if (field.kind === 'toggle') {
    const box = el('input', { type: 'checkbox', checked: now === true });
    box.dataset.characterField = key;
    box.onchange = () => write(box.checked || undefined);
    return el('label', { className: 'checkbox', title: field.help ?? '' }, box, field.label);
  }
  if (field.kind === 'text') {
    const input = el('input', { type: 'text', maxLength: field.maxLength, value: typeof now === 'string' ? now : '' });
    input.dataset.characterField = key;
    input.onchange = () => write(input.value.trim() || undefined);
    return el('label', { className: 'char-field', title: field.help ?? '' }, field.label, input);
  }
  const share = field.scale === 'percent' ? 100 : 1, value = (typeof now === 'number' ? now : field.fallback ?? field.min) * share;
  const slider = el('input', { type: 'range', min: String(field.min * share), max: String(field.max * share), step: String(field.scale === 'percent' ? 5 : field.step), value: String(value) });
  const says = (shown: number) => `${String(Math.round(shown * 100) / 100).replace('.', ',')}${field.scale === 'percent' ? ' %' : field.unit ? ` ${field.unit}` : ''}`;
  const reading = el('output', {}, says(value));
  slider.dataset.characterField = key;
  slider.setAttribute('aria-label', field.label);
  slider.oninput = () => { reading.textContent = says(slider.valueAsNumber); };
  slider.onchange = () => write(Math.round(slider.valueAsNumber / share * 1000) / 1000);
  return el('label', { className: 'settings-slider form-param', title: field.help ?? '' }, field.label, slider, reading);
}

/** « Son caractère »: what it does by itself, how far it sees, how fast it goes. */
export function natureSections(entity: Entity, room: Room, host: BehaviourHost): HTMLElement[] {
  const found: HTMLElement[] = [], type = entity.mechanism?.type;
  if (entity.slime) found.push(slimeSection(entity, host.update, 'nature'));
  const minds = companionSection(entity, room, host.edit);
  if (minds) found.push(minds);
  if (type === 'clerk' || type === 'z-pet') {
    const rows = Object.entries(mechanismFields[type] as Record<string, Field>).flatMap(([key, field]) => fieldRow(entity, key, field, host) ?? []);
    found.push(el('section', { className: 'form-settings' }, el('h3', {}, 'Avec R-01'), ...rows));
  }
  if (mobileRobot(entity)) {
    if (entity.route && !entity.courier) {
      const { min, max } = { min: 0.1, max: 3 }, speed = entity.route.speed;
      const slider = el('input', { type: 'range', min: String(min), max: String(max), step: '0.05', value: String(speed) }), says = (value: number) => `${String(Math.round(value * 100) / 100).replace('.', ',')} m/s`, reading = el('output', {}, says(speed));
      slider.dataset.characterField = 'speed';
      slider.setAttribute('aria-label', 'Vitesse quand il avance');
      slider.oninput = () => { reading.textContent = says(slider.valueAsNumber); };
      slider.onchange = () => host.update(entity.id, item => (item.route ? { ...item, route: { ...item.route, speed: slider.valueAsNumber } } : item));
      found.push(el('section', { className: 'form-settings' }, el('h3', {}, 'Allure'), el('label', { className: 'settings-slider form-param' }, 'Vitesse', slider, reading)));
    }
    const follows = courierFold(entity, host.update, room, () => undefined, false);
    if (follows instanceof HTMLDetailsElement) follows.open = true;
    found.push(el('section', { className: 'form-settings platform-settings' }, follows));
  }
  return found;
}

/** « Ce qu'il joue, et quand »: its movement at each moment of its own; undefined for one that has none. */
export function momentSections(entity: Entity, room: Room, host: BehaviourHost, mode?: MomentMode): HTMLElement[] {
  return [puppetGesturesSection(entity, room, host.edit, host.open, mode), behaviourMomentsSection(entity, room, host, mode), shotMomentsSection(entity, room, host, mode)].filter(section => section !== undefined);
}

/** One row by moment in both lists (`clerk-panel.ts`, `character-moments.ts`). */
const momentOf = (row: Element) => { const pick = row.querySelector<HTMLSelectElement>('select')!; return { pick, moment: pick.dataset.puppetMoment ?? pick.dataset.characterMoment!, words: row.querySelector('span')!.textContent! }; };
/** The same sections, less the moments nothing is chosen for; `asked`: one of them to choose now. */
export function onlySet(sections: readonly HTMLElement[], asked: (moment: string) => boolean) {
  const left: { readonly moment: string; readonly words: string }[] = [];
  const shown = sections.filter(section => {
    const rows = [...section.querySelectorAll('.clerk-gesture')], kept = rows.filter(row => { const { pick, moment } = momentOf(row); return pick.value !== '' || asked(moment); });
    for (const row of rows) if (!kept.includes(row)) { const { moment, words } = momentOf(row); left.push({ moment, words }); row.remove(); }
    const fold = section.querySelector('.choice-fold');
    if (fold) fold.replaceWith(...fold.querySelectorAll('.clerk-gesture'));
    return kept.length > 0;
  });
  return { left, shown };
}

/** In a word, on its tab. */
export function natureWord(entity: Entity): string {
  if (entity.slime) return entity.slime.temper === 'hunter' ? 'chasseur' : 'curieux';
  if (entity.courier) return entity.courier.start === 'follow' ? 'suit R-01' : entity.courier.start === 'carry' ? 'porte' : 'sur demande';
  if (entity.companion) return 'réagit à R-01';
  return characterOf(entity) && entity.mechanism ? 'réagit à R-01' : 'ne réagit pas';
}
