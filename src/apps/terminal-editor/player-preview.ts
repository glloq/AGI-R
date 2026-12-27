import { aiCast, type AiCastId } from '../../content/ai-cast';
import { DIALOGUE_CHANNELS, type DialogueChannel } from '../../content/dialogues';
import { artworkNames } from '../../content/surface-materials';
import { ZIA_MOODS, type ZiaMood } from '../../content/zia';
import { paintCastFace } from './cast-bar';
import { h } from './dom';

/**
 * « Ce que voit le joueur » (lot ZIA-NOEUDS-4, docs/108 § 3, greg 2026-12-18): a small player's
 * view at the top of the inspector, drawn like the game's (apps/zia): the notification at the top
 * centre, the phone on the right (questions and typed answers only go there), or, through a speaker,
 * a bubble that floats by it, turned to the player. The face is the speaking AI's, with the mood of
 * the message; her colour marks the frame and her name. Nothing here is clickable: the test below
 * plays the conversation.
 */
export interface PlayerView {
  readonly who: AiCastId;
  readonly channel: DialogueChannel;
  readonly text: string;
  readonly mood?: ZiaMood | undefined;
  readonly image?: keyof typeof artworkNames | undefined;
  readonly symbol?: string | undefined;
  /** A question with answers to pick. */
  readonly choices?: readonly string[] | undefined;
  /** A question answered by writing. */
  readonly typed?: boolean | undefined;
}

const words = (className: string, text: string, symbol?: string) => {
  const node = h('p', { className, textContent: text });
  if (symbol) node.dataset.symbol = symbol;
  return node;
};

function avatar(view: PlayerView) {
  const canvas = h('canvas', { width: 64, height: 64 });
  void paintCastFace(canvas, view.who, view.mood ? ZIA_MOODS[view.mood].face : 'neutral');
  return h('span', { className: 'dlg-pv-avatar' }, canvas);
}

export function playerPreview(view: PlayerView) {
  const member = aiCast[view.who];
  const screen = h('div', { className: 'dlg-pv-screen' });
  screen.dataset.dlgPreview = view.channel;
  screen.dataset.who = view.who;
  screen.style.setProperty('--ai-ink', member.ink);
  const name = h('b', { className: 'dlg-pv-name', textContent: member.name });
  const mood = view.mood ? ` · ${ZIA_MOODS[view.mood].label}` : '';
  const picture = view.image ? h('span', { className: 'dlg-pv-picture', textContent: `🖼 ${artworkNames[view.image]}` }) : '';
  if (view.channel === 'phone') {
    const answers = view.choices?.length
      ? h('div', { className: 'dlg-pv-choices' }, ...view.choices.map(label => h('span', { className: 'dlg-pv-choice', textContent: label })))
      : '';
    screen.append(h('div', { className: 'dlg-pv-phone' },
      h('div', { className: 'dlg-pv-phone-head' }, avatar(view), h('span', {}, name, h('small', { textContent: `en ligne${mood}` }))),
      h('div', { className: 'dlg-pv-phone-list' }, h('div', { className: 'dlg-pv-message' }, words('dlg-pv-text', view.text, view.symbol), picture), answers),
      view.typed ? h('div', { className: 'dlg-pv-type', textContent: 'Écrire…' }) : ''));
  } else if (view.channel === 'notify') {
    screen.append(h('div', { className: 'dlg-pv-notify' }, avatar(view), h('div', {}, name, words('dlg-pv-text', view.text, view.symbol), picture)));
  } else {
    // The bubble stays close to the speaker and always faces the player (docs/108 § 3).
    screen.append(
      h('span', { className: 'dlg-pv-speaker', title: 'Haut-parleur', textContent: '◉' }),
      h('div', { className: 'dlg-pv-bubble' }, name, words('dlg-pv-text', view.text, view.symbol)));
  }
  const caption = view.channel === 'phone'
    ? 'Téléphone : on y répond. Sans réseau, il arrive au retour du réseau.'
    : view.channel === 'notify'
      ? 'Notification en haut de l’écran, sans réponse. Sans réseau : la bulle d’un haut-parleur proche.'
      : 'Bulle près du haut-parleur, tournée vers le joueur, sans réponse. Rien au téléphone.';
  return h('figure', { className: 'dlg-pv' },
    h('figcaption', { textContent: `Ce que voit le joueur · ${DIALOGUE_CHANNELS[view.channel]}` }),
    screen,
    h('p', { className: 'term-hint', textContent: caption }));
}
