import { entityFamily, floorFamily, knockable, SOUND_FAMILY_LABELS } from '../../content/material-sounds';
import type { Entity, Room } from '../../content/room';
import { button, el } from '../dom';
import { icon } from '../icons';
import { heardUnder, onTheGround } from './plan-objects';
import type { SoundSlot } from './sound-slots';

/**
 * What R-01 makes heard with any thing of the plan (docs/237): the knock when it bumps into it, the
 * noise of its tracks over it, the rub of an object pushed over it. Each line is heard and changed
 * where the sound is set, « Robot » : nothing is written here.
 */
export interface ContactPanelHost {
  value(room: Room, slot: SoundSlot): string | undefined;
  play(slot: SoundSlot): void;
  select(slot: SoundSlot): void;
}

/** As high as this, a solid thing is climbed by a ramp or a hop and driven over: a pallet, a platform (m). */
const LOW = 0.35;

/** The sounds R-01 makes with this thing, by use. */
export function contactSlots(entity: Entity): { readonly use: 'impact' | 'roll' | 'push'; readonly slot: SoundSlot }[] {
  const type = entity.mechanism?.type;
  const floor = entity.structure === 'floor';
  const under = floor || heardUnder(entity) || type === 'elevator' || (entity.solid && !entity.structure && entity.size[1] <= LOW);
  const family = floorFamily(entity);
  return [
    ...(entity.solid && !floor && !(heardUnder(entity) && type !== 'conveyor') ? [{ use: 'impact' as const, slot: knockable(entity) ? { at: 'object' as const, id: entity.id } : { at: 'family' as const, family: entityFamily(entity), use: 'impact' as const } }] : []),
    ...(under ? (['roll', 'push'] as const).map(use => ({ use, slot: { at: 'family' as const, family, use } })) : []),
  ];
}

const USES = { impact: 'Quand R-01 le heurte', roll: 'Quand R-01 roule dessus', push: 'Quand un objet y est poussé' } as const;

export function contactPanel(host: ContactPanelHost) {
  const element = el('div', { className: 'sound-list sound-contact', hidden: true });
  /** `source`: the thing has sounds of its own shown above; nothing is said where R-01 adds none. */
  function refresh(room: Room, chosen: Entity | undefined, source: boolean) {
    const entity = chosen && source && !contactSlots(chosen).length ? undefined : chosen;
    const lines = entity ? contactSlots(entity) : [];
    element.hidden = !entity;
    if (!entity) { element.replaceChildren(); return; }
    element.replaceChildren(el('h3', {}, 'Au contact de R-01'),
      ...(lines.length ? lines.map(({ use, slot }) => {
        const family = use === 'impact' ? entityFamily(entity) : floorFamily(entity);
        const own = host.value(room, slot);
        const listen = button('', () => host.play(slot), `Écouter : ${USES[use].toLowerCase()}`);
        listen.className = 'sound-icon-button';
        listen.dataset.contactPlay = use;
        listen.setAttribute('aria-label', listen.title);
        listen.insertAdjacentHTML('afterbegin', icon('play'));
        const change = button('Changer', () => host.select(slot), use === 'impact' ? 'Choisir un autre son' : 'Choisir un autre son, pour tous les sols de cette matière');
        change.dataset.contactChange = use;
        const line = el('div', { className: 'sound-contact-line' },
          el('div', {}, el('small', {}, USES[use]), el('strong', {}, own ? `${SOUND_FAMILY_LABELS[family]} · ${own}` : SOUND_FAMILY_LABELS[family])), listen, change);
        line.dataset.contact = `${use}:${family}`;
        return line;
      }) : [el('p', { className: 'sound-source-type' }, onTheGround(entity) ? 'Trop mince pour changer le bruit : on entend le sol qui est dessous.' : 'R-01 passe au travers : aucun choc ni roulement.')]));
  }
  return { element, refresh };
}
