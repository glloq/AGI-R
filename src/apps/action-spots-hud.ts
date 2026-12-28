import type { Entity } from '../content/room';
import { manyTurns } from '../content/hand-traits';
import { actionSpots, type ActionSpot, type SpotAct } from '../runtime/action-spots';
import type { World } from '../runtime/world';
import { keyboardKind, keyCap } from '../core/keyboard';
import { iconSvg, PLAY_PATHS } from './icons-play';

/**
 * The action buttons on the things themselves (TACTILE-1, docs/142, ADR 0214), on a PC as on a
 * phone: « Appuyer », « Saisir », « Lire » above what R-01 can use from here, « Poser » and the two
 * turns around what it holds, a dot on what is a little too far. The keys (E, G, R, T) do the same
 * and are written on the buttons where there is a keyboard. HTML over the canvas: built again only
 * when the list changes, moved only when a frame of the 3D view was drawn (transforms).
 */
const HAND = '<path d="M9 12V5.5a1.5 1.5 0 0 1 3 0V11l5 1.2c1.5.4 2.2 1.5 2 3L18 21h-8l-4.5-6a1.5 1.5 0 0 1 2.3-1.9z"/>';
const GLYPHS: Readonly<Record<string, string>> = {
  grip: '<path d="M12 3v4"/><path d="M7 7h10"/><path d="M8 7l-3 5.5L8.5 18"/><path d="M16 7l3 5.5-3.5 5.5"/>',
  drop: '<path d="M12 4v11M8 11l4 4 4-4M4 20h16"/>',
  throw: '<path d="M4 19C6 9 12 5 19 8"/><path d="M14.5 5l5 3-3 5"/>',
  'turn-left': '<path d="M5 12a7 7 0 1 0 2.5-5.3"/><path d="M4 4l3.5 3-3.5 2.5"/>',
  'turn-right': '<path d="M19 12a7 7 0 1 1-2.5-5.3"/><path d="M20 4l-3.5 3 3.5 2.5"/>',
  Lire: '<path d="M2 12s4-6.5 10-6.5S22 12 22 12s-4 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  Verrouillé: PLAY_PATHS.lock,
  use: HAND,
  back: '<path d="M5 12a7 7 0 1 0 2.5-5.3"/><path d="M4 4l3.5 3-3.5 2.5"/>',
};
const KEYS: Readonly<Record<SpotAct, string>> = { use: 'E', back: 'T', grip: 'G', drop: 'G', throw: 'G', 'turn-left': 'R', 'turn-right': 'T' };
/** The buttons keep clear of ZIA's notification above and of the status line below (CSS pixels, at the thing). */
const MARGIN = { side: 96, top: 146, bottom: 64 } as const;
/** On a phone the thumbs hold the lower corners: lying down, the buttons stay between them. */
const PHONE_MARGIN = { lying: { side: 170, top: 104, bottom: 44 }, upright: { side: 44, top: 146, bottom: 24 } } as const;
type Margin = { readonly side: number; readonly top: number; readonly bottom: number };
/** Two buttons closer than this are set side by side (CSS pixels). */
const APART = 68;
/** What stands between a thing and its button's upper edge: the button, its stem, a little air (CSS pixels). */
const SPOT_ABOVE = 88;
/** From the held thing to each turn button (CSS pixels). */
const TURN_SIDE = 62;

export interface ActionSpotsActions {
  use(entity: Entity): void;
  /** Takes that thing, or puts it down when it is held. */
  grip(entity: Entity): void;
  turn(direction: -1 | 1): void;
  /** Keeps turning a crank of several turns while its button is held; nothing: let go. */
  wind(entity: Entity | undefined, back?: boolean): void;
  /** « Lancer » pressed on a thing held: the throw charges; nothing: let go, it leaves. */
  toss(entity: Entity | undefined): void;
  fold(): void;
}

type Place = (point: readonly [number, number, number], margin: Margin) => { readonly x: number; readonly y: number; readonly inside: boolean };

export function mountActionSpots(host: HTMLElement, world: World, place: Place, actions: ActionSpotsActions) {
  const layer = Object.assign(document.createElement('div'), { className: 'action-spots' });
  layer.dataset.actionSpots = '';
  host.append(layer);
  let shown = '';
  let placed: { element: HTMLElement; entity?: Entity; act: SpotAct | 'fold' | 'dot' }[] = [];

  function button(name: string, label: string, glyph: string, key: string, run: () => void) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'action-spot';
    element.tabIndex = -1;
    element.title = label;
    element.setAttribute('aria-label', label);
    element.innerHTML = iconSvg(glyph);
    element.append(Object.assign(document.createElement('span'), { textContent: name }));
    if (key) element.append(Object.assign(document.createElement('kbd'), { textContent: keyCap(key) }));
    // The canvas keeps the keyboard: a click must not take the focus from it.
    element.addEventListener('pointerdown', event => event.preventDefault());
    element.addEventListener('click', run);
    return element;
  }

  function build(spots: readonly ActionSpot[], dots: readonly Entity[], target: Entity | undefined, fold: string | undefined) {
    const taking = spots.some(spot => spot.act === 'grip');
    placed = spots.map(({ entity, act, verb }) => {
      const turning = act === 'turn-left' || act === 'turn-right';
      // G does one thing at a time: it takes what is in reach, else puts down the last thing taken.
      const key = (act === 'use' && entity !== target) || ((act === 'drop' || act === 'throw') && (taking || entity !== (world.dragged?.entity ?? world.heldObject))) ? '' : KEYS[act];
      const element = button(turning ? '' : verb, `${verb} · ${entity.label}`, GLYPHS[verb] ?? GLYPHS[act]!, key, () => {
        if (act === 'throw' || (manyTurns(entity) && (act === 'use' || act === 'back'))) return;
        if (act === 'use') actions.use(entity);
        else if (turning) actions.turn(act === 'turn-left' ? -1 : 1);
        else actions.grip(entity);
      });
      element.dataset.spot = `${act}:${entity.id}`;
      if (manyTurns(entity) && (act === 'use' || act === 'back')) {
        // Held, it keeps turning (MAINS-7).
        element.addEventListener('pointerdown', () => actions.wind(entity, act === 'back'));
        for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) element.addEventListener(type, () => actions.wind(undefined));
      }
      if (act === 'throw') {
        element.title = `Lancer · ${entity.label} (maintenir : la force monte et descend, la molette la règle ; relâcher)`;
        element.addEventListener('pointerdown', () => actions.toss(entity));
        for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) element.addEventListener(type, () => actions.toss(undefined));
      }
      if (turning) element.classList.add('action-spot-turn');
      if (verb === 'Verrouillé') element.dataset.locked = '';
      if (act === 'use' && entity === target) element.dataset.interact = '';
      return { element, entity, act };
    });
    if (fold) {
      const element = button(fold, fold, GLYPHS.drop!, 'E', actions.fold);
      element.dataset.interact = '';
      element.dataset.spot = 'fold';
      placed.push({ element, act: 'fold' });
    }
    for (const entity of dots) {
      const element = Object.assign(document.createElement('i'), { className: 'action-dot' });
      element.dataset.actionDot = entity.id;
      element.setAttribute('aria-hidden', 'true');
      placed.push({ element, entity, act: 'dot' });
    }
    layer.replaceChildren(...placed.map(item => item.element));
  }

  function move() {
    const edges: Margin = !host.hasAttribute('data-touch') ? MARGIN : host.clientWidth > host.clientHeight ? PHONE_MARGIN.lying : PHONE_MARGIN.upright;
    // An AI's notification on screen: the buttons stay under it, a finger must not find it in their place.
    const notice = placed.length ? host.querySelector<HTMLElement>(':scope > .zia-notify:not([hidden])') : null;
    const margin = notice ? { ...edges, top: Math.max(edges.top, notice.offsetTop + notice.offsetHeight + SPOT_ABOVE) } : edges;
    const taken: { x: number; y: number }[] = [];
    for (const { element, entity, act } of placed) {
      const at = entity ? world.position(entity) : world.player;
      const top = act === 'dot' || act === 'turn-left' || act === 'turn-right' ? 0 : entity ? entity.size[1] / 2 : 0.45;
      const spot = place([at[0], at[1] + top, at[2]], margin);
      let { x } = spot;
      if (act === 'dot') element.hidden = !spot.inside;
      else if (act === 'turn-left' || act === 'turn-right') x += act === 'turn-left' ? -TURN_SIDE : TURN_SIDE;
      else {
        const crowded = () => taken.some(other => Math.abs(other.x - x) < APART && Math.abs(other.y - spot.y) < APART);
        const step = x > host.clientWidth - margin.side - APART * 2 ? -APART : APART;
        while (crowded() && x > 0 && x < host.clientWidth) x += step;
        taken.push({ x, y: spot.y });
        element.toggleAttribute('data-edge', !spot.inside || x !== spot.x);
      }
      element.style.transform = `translate(${Math.round(x)}px, ${Math.round(spot.y)}px)`;
    }
  }

  return {
    /** The buttons of this instant; `undefined`: none (a panel is open, a cinematic plays). Returns their list as text. */
    update(state: { readonly targets: readonly Entity[]; readonly target?: Entity; readonly firstPerson: boolean; readonly fold?: string } | undefined) {
      const { buttons, dots } = state ? actionSpots(world, state) : { buttons: [], dots: [] };
      const text = [...buttons.map(spot => `${spot.act}:${spot.entity.id}:${spot.verb}`), ...(state?.fold ? [`fold:${state.fold}`] : []), ...dots.map(entity => `dot:${entity.id}`)].join(' ');
      const key = `${text}|${state?.target?.id ?? ''}|${keyboardKind()}`;
      if (key !== shown) {
        shown = key;
        build(buttons, dots, state?.target, state?.fold);
        move();
      }
      return text;
    },
    /** After a drawn frame: the buttons follow their things. */
    move,
    dispose() { layer.remove(); },
  };
}
export type ActionSpotsHud = ReturnType<typeof mountActionSpots>;
