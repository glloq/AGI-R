import { aiCast, aiCastIds, castOf, type AiCastId } from '../../content/ai-cast';
import type { FaceId } from '../../content/console-faces';
import type { Entity, Room } from '../../content/room';
import { isZiaScreenModel, screenColours } from '../../content/zia-screens';
import { h } from './dom';
import { mountVoicePanel } from './voice-panel';

/**
 * « Distribution » (lot IA-2, docs/96, greg 2026-12-17): who is who. greg 2026-12-18: condensed at
 * the top of the left column, a row of small faces (the chosen one named on one line), to give the
 * height back to the graph; the chosen AI is the one a new dialogue gives the words to. One card per AI of the cast, her face, her colour and how many screens of the
 * level show her; the chosen card is the one the page talks about, and its screens are listed with
 * the choice of who each one shows. The logic (messages, moods, phone) is ZIA's for every face: the
 * other AIs lend their face to the screens chosen for them, until their own personalities (IA-3).
 */

export interface CastBarHost {
  room(): Room | undefined;
  commit(room: Room): boolean;
  report(text: string): void;
  /** Another AI chosen. */
  chosen?(who: AiCastId): void;
}

type Painters = {
  readonly cast: typeof import('../../rendering/console/cast-painter');
  readonly motion: typeof import('../../rendering/console/motion');
  readonly paint: typeof import('../../rendering/console/paint');
  readonly marks: typeof import('../../rendering/console/face-painter')['drawMark'];
};
let painters: Promise<Painters> | undefined;
const loadPainters = () => painters ??= Promise.all([
  import('../../rendering/console/cast-painter'), import('../../rendering/console/motion'),
  import('../../rendering/console/paint'), import('../../rendering/console/face-painter'),
]).then(([cast, motion, paint, faces]) => ({ cast, motion, paint, marks: faces.drawMark }));

/** The screens of the level that may show an AI: ZIA's own (`zia`) or a screen of the kit that could. */
export const castScreens = (room: Room | undefined) => (room?.entities ?? []).filter(entity => entity.zia !== undefined);

/** Paints the face of `who` on `canvas` (at rest, or the expression `look`), as the screens of the game draw it. */
export function paintCastFace(canvas: HTMLCanvasElement, who: AiCastId, look: FaceId = 'neutral') {
  return loadPainters().then(({ cast, motion, paint, marks }) => {
    const member = aiCast[who];
    const colours = { ink: member.ink, background: member.background };
    const face = new motion.FaceMotion();
    face.show(look, 0);
    const frame = face.frame(1);
    paint.paintConsoleScreen(canvas, { mode: 'face', face: look }, true, who === 'zia'
      ? (g, cx, cy, size, ink) => motion.paintFaceFrame(g, frame, cx, cy, size, ink, marks)
      : (g, cx, cy, size, ink) => cast.paintCastFrame(g, who, frame, cx, cy, size, ink, colours.background, marks), colours);
  });
}

export function mountCastBar(host: CastBarHost) {
  let chosen: AiCastId = 'zia';
  /** The list of screens stays open from one redraw to the next once opened. */
  let listOpen = false;
  const cards = h('div', { className: 'cast-cards', role: 'group' });
  cards.setAttribute('aria-label', 'Distribution : les IA du niveau');
  cards.dataset.castCards = '';
  const detail = h('div', { className: 'cast-detail' });
  detail.dataset.castDetail = '';
  const caption = h('p', { className: 'cast-caption' });
  caption.dataset.castCaption = '';
  // VOIX-1 (docs/109): the voice of the chosen AI, folded under her screens.
  const voice = mountVoicePanel(host);
  const element = h('section', { className: 'cast-bar', ariaLabel: 'Distribution' }, cards, caption);
  // ZUX-11 (docs/126): her screens and her voice, folded, under the sections of the page (the
  // page places them): opening the voice no longer pushes the sections down.
  const extras = h('section', { className: 'cast-extras', ariaLabel: 'Écrans et voix de l’IA choisie' }, detail, voice.element);
  extras.dataset.castExtras = '';
  element.dataset.castBar = '';
  const buttons = new Map<AiCastId, { button: HTMLButtonElement; count: HTMLElement }>();

  for (const id of aiCastIds) {
    const member = aiCast[id];
    const canvas = h('canvas', { className: 'cast-face', width: 96, height: 66 });
    canvas.setAttribute('aria-hidden', 'true');
    const count = h('small', { className: 'cast-count' });
    const button = h('button', { type: 'button', className: 'cast-card', title: `${member.name} · ${member.colour} · ${member.role}` },
      canvas, h('span', { className: 'cast-name', textContent: member.name }), count);
    button.setAttribute('aria-label', member.name);
    button.dataset.castWho = id;
    button.style.setProperty('--cast-ink', member.ink);
    button.style.setProperty('--cast-bg', member.background);
    button.onclick = () => choose(id);
    buttons.set(id, { button, count });
    cards.append(button);
    void paintCastFace(canvas, id);
  }

  function choose(id: AiCastId) {
    if (id === chosen) return;
    chosen = id;
    render();
    host.chosen?.(id);
  }

  /** Changes who one screen of the level shows. */
  function show(entity: Entity, who: AiCastId) {
    const room = host.room();
    if (!room || !entity.zia) return;
    const { who: _old, ...zia } = entity.zia;
    void _old;
    const next = who === 'zia' ? zia : { ...zia, who };
    if (host.commit({ ...room, entities: room.entities.map(item => item.id === entity.id ? { ...item, zia: next } : item) })) {
      host.report(`${entity.label ?? entity.id} montre maintenant ${aiCast[who].name}.`);
    }
  }

  function render() {
    const screens = castScreens(host.room());
    for (const [id, { button, count }] of buttons) {
      const shown = screens.filter(entity => castOf(entity.zia) === id).length;
      count.textContent = String(shown);
      count.title = shown ? `${shown} écran${shown > 1 ? 's' : ''}` : 'aucun écran';
      button.setAttribute('aria-pressed', String(id === chosen));
      button.dataset.castShown = String(shown);
    }
    const list = h('ul', { className: 'cast-screens' });
    for (const entity of screens) {
      const select = h('select');
      select.setAttribute('aria-label', `Qui s’affiche sur ${entity.label ?? entity.id}`);
      select.dataset.castScreen = entity.id;
      for (const id of aiCastIds) select.append(h('option', { value: id, textContent: aiCast[id].name, selected: castOf(entity.zia) === id }));
      select.onchange = () => show(entity, select.value as AiCastId);
      const colours = screenColours(entity.zia);
      const swatch = h('span', { className: 'zia-tint' });
      swatch.style.cssText = `background:${colours.background};border:2px solid ${colours.ink}`;
      const item = h('li', {}, swatch, h('span', { textContent: entity.label ?? entity.id, title: isZiaScreenModel(entity.model) ? '' : 'Terminal' }), select);
      if (castOf(entity.zia) === chosen) item.className = 'cast-own';
      list.append(item);
    }
    const member = aiCast[chosen];
    const own = screens.filter(entity => castOf(entity.zia) === chosen).length;
    caption.replaceChildren(h('b', { textContent: member.name }), ` · ${member.role} · ${own ? `${own} écran${own > 1 ? 's' : ''}` : 'aucun écran'}`);
    caption.style.setProperty('--cast-ink', member.ink);
    const fold = h('details', { className: 'cast-screens-fold', open: listOpen }, h('summary', { textContent: `Écrans et qui ils montrent (${screens.length})` }), list);
    fold.dataset.castScreens = '';
    fold.ontoggle = () => { listOpen = fold.open; };
    // greg 2026-12-18: no text under the cast; the chosen card says who is set, the fold lists the screens.
    detail.replaceChildren(...(screens.length ? [fold] : []));
    voice.render(chosen);
  }

  // Drawn by the page's own render (the room is not there yet when the page is built).
  return { element, extras, render, chosen: () => chosen, choose: (id: AiCastId) => { chosen = id; render(); } };
}
