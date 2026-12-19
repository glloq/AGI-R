import type { LiftPanel } from '../runtime/world';

/**
 * Floor panel of a lift (lot ESC-3, greg 2026-12-18): shown at the right of the view while R-01
 * rides an auto lift with floors. One button per floor it serves, from the top; the floors of the
 * decor it never reaches (`fake`) stay greyed and answer « Accès refusé »: under the served ones
 * for a basement (« -1 », « Sous-sol »), above them otherwise. Written only when the
 * panel changes (after a tick), never per frame.
 */
/** A fake floor under the served ones (ESC-4): « -1 », « -2 », « Sous-sol », « SS1 », « Cave »… */
export const isBasement = (label: string) => /^\s*(-\s*\d|sous|ss\s*\d|cave|parking\s*-)/i.test(label);

export function mountLiftPanelHud(host: HTMLElement, call: (entity: string, stop: number) => void) {
  const panel = document.createElement('div');
  panel.className = 'lift-panel';
  panel.dataset.liftPanel = '';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', "Panneau de l'ascenseur");
  panel.hidden = true;
  const note = Object.assign(document.createElement('p'), { className: 'lift-panel-note' });
  note.setAttribute('role', 'status');
  host.append(panel);
  let shown = '';

  const button = (label: string, onClick: () => void) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.textContent = label;
    // The canvas keeps the keyboard: a click must not take the focus from it.
    item.tabIndex = -1;
    item.addEventListener('pointerdown', event => event.preventDefault());
    item.addEventListener('click', onClick);
    return item;
  };

  return {
    /** The panel of the lift ridden, or undefined; returns whether the page was written. */
    set(lift: LiftPanel | undefined) {
      const key = lift ? JSON.stringify(lift) : '';
      if (key === shown) return false;
      const entity = shown && lift && JSON.parse(shown).entity === lift.entity;
      shown = key;
      panel.hidden = !lift;
      if (!entity) note.textContent = '';
      if (!lift) return true;
      const title = Object.assign(document.createElement('b'), { className: 'lift-panel-title', textContent: 'Ascenseur' });
      const fake = lift.fake.map(label => {
        const item = button(label, () => { note.textContent = `${label} : accès refusé`; });
        item.dataset.liftFake = label;
        item.setAttribute('aria-disabled', 'true');
        return item;
      });
      const floors = lift.floors.map((floor, stop) => {
        const item = button(floor.label, () => call(lift.entity, stop));
        item.dataset.liftStop = String(stop);
        item.dataset.state = floor.here ? 'here' : floor.goal ? 'goal' : 'idle';
        if (floor.here) item.setAttribute('aria-current', 'true');
        return item;
      });
      // From the top, as on a real panel; each list is written from the bottom up.
      const below = fake.filter(item => isBasement(item.dataset.liftFake!));
      const above = fake.filter(item => !below.includes(item));
      panel.replaceChildren(title, ...above.reverse(), ...floors.reverse(), ...below.reverse(), note);
      return true;
    },
    describe() {
      if (panel.hidden) return 'none';
      return [...panel.querySelectorAll<HTMLButtonElement>('button')].map(item =>
        `${item.textContent}${item.dataset.liftFake !== undefined ? ':fake' : item.dataset.state === 'idle' ? '' : `:${item.dataset.state}`}`).join('|');
    },
    dispose() {
      panel.remove();
    },
  };
}
