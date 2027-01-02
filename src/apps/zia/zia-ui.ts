import './zia-ui.css';
import { consoleFaces, type FaceId } from '../../content/console-faces';
import { ZIA_ANSWER_NETWORK, ZIA_MOODS, ZIA_NETWORK_WORDS, type ZiaNetwork } from '../../content/zia';
import { reducedAnimations } from '../layout';
import { paintFace } from '../../rendering/console/face-painter';
import type { ZiaPost } from '../../runtime/zia-memory';
import { aiCast, aiCastIds, type AiCastId } from '../../content/ai-cast';
import { listens } from '../../content/zia-keywords';
import type { World } from '../../runtime/world';
import { keyCap, keyText } from '../../core/keyboard';

/**
 * ZIA in the player's view (lots Z-3 to Z-7, docs/72 § 7; greg 2026-12-12):
 * - her notification at the top centre, opened by her when she writes (where R-01 has her network),
 *   folded away after the time to read it; a click opens the phone;
 * - the network icon in the player's corner, between the battery and the gear: her network where
 *   R-01 stands (no notification on entering it); a click opens the phone;
 * - the phone (C): one conversation per AI (her messages, the answers to pick, her pictures), the only
 *   place to answer; with several AIs, a menu says who writes, what is unread and who waits for an
 *   answer (lot TEL-1, docs/187). A question opens it by itself on her conversation, once R-01 stands
 *   still (lot TEL-2, greg 2026-12-27), and it goes away when R-01 drives off, the question answered; An AI is listed once she wrote, or when the level lets the player write to her;
 * - without network, nothing is notified, not even that a message waits: the messages and their
 *   notification come with the network (lot TEL-3, greg 2026-12-27);
 * - what she says by a speaker is a bubble in the 3D view: no shadow, no button, it only floats a few
 *   seconds and never enters the phone, network or not (TEL-3).
 * Loaded on demand, only in a level that uses her; its DOM changes only when what it shows does.
 */

export interface ZiaUiOptions {
  readonly world: World;
  /** The last message known when the play opened: the later ones are announced, even those written while this window was loading. */
  readonly said: number;
  /** Puts the network icon in the player's corner. */
  insert(node: HTMLElement): void;
  /** Client coordinates of a point of the world in view, or undefined. */
  project(point: readonly [number, number, number]): readonly [number, number] | undefined;
  answer(seq: number, choice: number): void;
  /** ZA-3; lot ALL-IA: `to` is the AI of the cast the player writes to. */
  type?(text: string, to: AiCastId): void;
  /** A beep of ZIA; `from`: the speaker it comes out of (its reach and the walls on the way count, SO-U7). */
  sound(event: 'zia-message' | 'zia-network', from?: string): void;
  /** VOIX-1 (docs/109): says her words aloud in the voice of the AI that writes; `from` as for `sound`. */
  speak?(post: ZiaPost, from?: string): void;
  expose(value: string): void;
  /** TEL-2: R-01 is driven, or the picture is taken (a shot, another window): the phone does not open by itself now. */
  busy(): 'driving' | 'taken' | false;
  /** Asks for a frame (a click changed what shows). */
  wake(): void;
}

/** TEL-2: how long R-01 must have stood still before a question opens the phone (s). */
const STILL = 0.5;
/** Letters per second of her words on a medium network. */
const TYPING = 24;
/** Seconds a notification or a bubble stays: a base, then per letter, then for a question. */
const readSeconds = (text: string, question: boolean) => Math.min(14, 3.5 + text.length * 0.06) + (question ? 6 : 0);

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
};
const button = (className: string, label: string, text = '') => {
  const node = el('button', className, text);
  node.type = 'button';
  node.tabIndex = -1;
  node.setAttribute('aria-label', label);
  node.title = label;
  // The canvas keeps the keyboard: a click must not take the focus from it.
  node.addEventListener('pointerdown', event => event.preventDefault());
  return node;
};

/** Her words (the line of a meaning is drawn by the world when she posts it). */
export function ziaText(post: Pick<ZiaPost, 'text'>) {
  return keyText(post.text ?? '');
}

/** A paragraph of her words, a direction's big symbol before them (Z-10). */
function words(className: string, post: Pick<ZiaPost, 'symbol'>, text: string) {
  const node = el('p', className, text);
  if (post.symbol) node.dataset.symbol = post.symbol;
  return node;
}

function faceCanvas(size = 32) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}
function paint(target: HTMLCanvasElement, id: FaceId) {
  const g = target.getContext('2d');
  if (!g) return;
  const s = target.width;
  g.fillStyle = '#041a0b';
  g.fillRect(0, 0, s, s);
  paintFace(g, consoleFaces[id], s / 2, s / 2 + 1, s * 0.34, '#a6ff3a');
}

type CastPainters = readonly [typeof import('../../rendering/console/cast-painter'), typeof import('../../runtime/face-motion'), typeof import('../../rendering/console/face-painter')['drawMark']];
let castPainters: Promise<CastPainters> | undefined;

/**
 * Lot IA-3: the avatar of another AI of the cast, painted with her own face and colours (the painter
 * comes on demand with her first message). `done` is called once painted.
 */
function paintCast(target: HTMLCanvasElement, who: Exclude<AiCastId, 'zia'>, id: FaceId, done: () => void) {
  castPainters ??= Promise.all([import('../../rendering/console/cast-painter'), import('../../runtime/face-motion'), import('../../rendering/console/face-painter')])
    .then(([cast, motion, faces]) => [cast, motion, faces.drawMark] as const);
  void castPainters.then(([cast, motion, marks]) => {
    const g = target.getContext('2d');
    // Another face took this place while the painter was loading.
    if (!g || target.dataset.face !== `${who}|${id}`) return;
    const s = target.width;
    const member = aiCast[who];
    g.fillStyle = member.background;
    g.fillRect(0, 0, s, s);
    const face = new motion.FaceMotion();
    face.show(id, 0);
    cast.paintCastFrame(g, who, face.frame(1), s / 2, s / 2 + 2, s * 0.42, member.ink, member.background, marks, 'socket');
    done();
  });
}

/** Paints the face of an AI of the cast, unless it is there already. */
function paintAvatar(target: HTMLCanvasElement, who: AiCastId, id: FaceId, done: () => void) {
  const key = `${who}|${id}`;
  if (target.dataset.face === key) return;
  target.dataset.face = key;
  if (who === 'zia') paint(target, id);
  else paintCast(target, who, id, done);
}

/**
 * JOUEUR-2: a part of the page in the colours of the AI that speaks, with her own way to come in
 * (zia-ui.css, by `data-ai`); still under « animations réduites ».
 */
function dress(node: HTMLElement, who: AiCastId) {
  node.dataset.ai = who;
  node.style.setProperty('--zia-ink', aiCast[who].ink);
  node.style.setProperty('--zia-bg', aiCast[who].background);
  node.toggleAttribute('data-calm', reducedAnimations());
}

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

/** The network icon: four bars, lit as her network is. */
function bars(level: ZiaNetwork | -1) {
  const heights = [5, 8, 11, 14];
  return `<svg viewBox="0 0 20 16" aria-hidden="true">${heights.map((h, i) => `<rect x="${1 + i * 5}" y="${16 - h}" width="3.4" height="${h}" rx="1" class="${level >= 0 && i <= level ? 'on' : ''}"/>`).join('')}${level === 0 ? '<path d="M3 3 L17 15 M17 3 L3 15" class="cut"/>' : ''}</svg>`;
}

export function mountZiaUi(host: HTMLElement, options: ZiaUiOptions) {
  const { world } = options;
  const zia = world.zia;
  // ---- The network icon ---------------------------------------------------------------------
  const wifi = button('player-zia-network', 'Réseau de ZIA');
  wifi.dataset.ziaNetwork = '';
  options.insert(wifi);
  // ---- The notification at the top centre ------------------------------------------------------
  const notify = el('section', 'zia-notify');
  notify.dataset.ziaNotify = '';
  notify.setAttribute('role', 'status');
  notify.hidden = true;
  const notifyFace = faceCanvas();
  const notifyBody = el('div', 'zia-notify-body');
  const notifyName = el('strong', 'zia-notify-name', 'ZIA');
  const notifyText = el('p', 'zia-notify-text');
  notifyBody.append(notifyName, notifyText);
  const notifyReply = button('zia-notify-reply', 'Répondre (téléphone)', 'Répondre');
  const notifyClose = button('zia-notify-close', 'Fermer la notification', '✕');
  // Her network, left of the ✕ (greg, answer 482): red when it is cut.
  const notifyNet = el('span', 'zia-notify-net');
  notifyNet.dataset.ziaNotifyNet = '';
  const notifyAvatar = el('span', 'zia-avatar');
  notifyAvatar.append(notifyFace);
  notify.append(notifyAvatar, notifyBody, notifyReply, notifyNet, notifyClose);
  // ---- The phone ----------------------------------------------------------------------------
  const phone = el('section', 'zia-phone');
  phone.dataset.ziaPhone = '';
  phone.setAttribute('aria-label', 'Téléphone');
  phone.hidden = true;
  const phoneHead = el('header', 'zia-phone-head');
  // Lot TEL-1: back to the menu of the conversations, with what is unread in the others.
  const phoneBack = button('zia-phone-back', 'Toutes les conversations', '‹');
  phoneBack.dataset.ziaBack = '';
  const phoneFace = faceCanvas(40);
  const phoneAvatar = el('span', 'zia-avatar zia-avatar-big');
  phoneAvatar.append(phoneFace);
  const phoneTitles = el('div', 'zia-phone-titles');
  const phoneMood = el('span', 'zia-phone-mood');
  const phoneName = el('strong', 'zia-phone-name');
  phoneTitles.append(phoneName, phoneMood);
  const phoneBars = el('span', 'zia-phone-bars');
  const phoneClose = button('zia-phone-close', `Ranger le téléphone (${keyCap('C')})`, '✕');
  phoneHead.append(phoneBack, phoneAvatar, phoneTitles, phoneBars, phoneClose);
  const menu = el('ul', 'zia-phone-contacts');
  menu.dataset.ziaContacts = '';
  menu.setAttribute('aria-label', 'Conversations');
  const list = el('ol', 'zia-phone-list');
  list.setAttribute('role', 'log');
  const phoneFoot = el('p', 'zia-phone-foot');
  // ZA-3 (greg's answer 486): free words to her, where the level gives her keywords.
  const typing = el('form', 'zia-phone-type');
  typing.dataset.ziaType = '';
  const typingInput = el('input', 'zia-phone-input');
  typingInput.type = 'text';
  typingInput.maxLength = 120;
  const typingSend = el('button', 'zia-phone-send', 'Envoyer');
  typingSend.type = 'submit';
  typing.append(typingInput, typingSend);
  // The game's keys must not drive R-01 while the player writes.
  typingInput.addEventListener('keydown', event => { event.stopPropagation(); if (event.key === 'Escape') typingInput.blur(); });
  typingInput.addEventListener('keyup', event => event.stopPropagation());
  typing.onsubmit = event => {
    event.preventDefault();
    const text = typingInput.value.trim();
    if (!text || shown === 'menu') return;
    typingInput.value = '';
    options.type?.(text, shown);
  };
  typing.hidden = true;
  phone.append(phoneHead, menu, list, typing, phoneFoot);
  // ---- Bubbles by the speakers ---------------------------------------------------------------
  const bubbles = el('div', 'zia-bubbles');
  host.append(notify, phone, bubbles);

  /** Lot TEL-1: what the phone shows, the menu of the conversations or the one with an AI. */
  let shown: AiCastId | 'menu' = 'zia';
  /** The words begun to each AI, kept while another conversation shows. */
  const drafts = new Map<AiCastId, string>();
  /** The messages announced, and those read (by `seq`): what the level had said before is both. */
  const old = zia.state.posts.filter(post => post.seq <= options.said).map(post => post.seq);
  const announced = new Set(old);
  const read = new Set(old);
  let seen = '';
  let network: ZiaNetwork | -1 = -1;
  let notifying: { post: ZiaPost; until: number } | undefined;
  let notifyShown = '-';
  let phoneShown = '-';
  let badge = -1;
  /** TEL-2: the question that will open the phone, since when R-01 stands still, and whether the phone opened by itself. */
  let asking: ZiaPost | undefined;
  let stillSince: number | undefined;
  let openedAlone = false;
  const floating: { post: ZiaPost; node: HTMLElement; at: readonly [number, number, number]; until: number; box?: string; width: number; height: number }[] = [];
  /** Lot ZIA-NOEUDS-5: how far the bubble stands out of its speaker, toward the player (m). */
  const BUBBLE_OUT = 0.35;
  /** Pictures painted once per message, kept while the phone lists them. */
  const pictures = new Map<number, HTMLCanvasElement>();
  let paintArtwork: typeof import('../../rendering/surfaces/artworks').paintArtwork | undefined;

  /** The faces of the menu, one canvas per AI, kept from one drawing to the next. */
  const faces = new Map<AiCastId, HTMLCanvasElement>();
  /** COMPLEXE-5: said by an AI set to speak by the speakers (`settings.voices[who].speaker`). */
  const spokenAloud = (post: ZiaPost) => world.room.settings?.voices?.[post.who ?? 'zia']?.speaker === true;
  /** Lot IA-3: the AI whose message the notification shows. */
  let speaking: AiCastId = 'zia';
  const faceOf = (who: AiCastId): FaceId => (network === 0 && who === 'zia' ? 'offline' : ZIA_MOODS[zia.moodOf(who)].face);
  /** The conversation with an AI: her messages that came through the network, never what a speaker said (TEL-3). */
  const thread = (who: AiCastId) => zia.state.posts.filter(post => post.via === 'network' && (post.who ?? 'zia') === who);
  /** What came through the network and was not read. */
  const unreadOf = (who: AiCastId) => thread(who).filter(post => !read.has(post.seq)).length;
  const unread = () => zia.state.posts.filter(post => post.via === 'network' && !read.has(post.seq)).length;
  /** The AIs the phone lists: those who wrote, and those the level lets the player write to. The others stay hidden. */
  const contacts = () => {
    const can = writable();
    const last = (who: AiCastId) => thread(who).at(-1)?.seq ?? 0;
    return aiCastIds.filter(who => can.includes(who) || last(who) > 0).sort((a, b) => last(b) - last(a));
  };
  /** Whether her last message waits for an answer: a choice to pick, or words to write. */
  const waitsFor = (who: AiCastId) => {
    const last = thread(who).at(-1);
    return world.dialogues.awaits().includes(who) || (last?.choices !== undefined && last.answered === undefined)
      || thread(who).some(post => post.choices && post.answered === undefined && world.dialogues.waits(post.seq));
  };
  const viewed = (who: AiCastId) => phone.hidden !== true && shown === who;
  const typed = (post: ZiaPost, text: string) => (network === 2 && post.via === 'network' ? text.slice(0, Math.max(1, Math.floor((world.seconds - post.at) * TYPING))) : text);

  /** TEL-2: a message still waiting for an answer, to pick or to write. */
  const open = (post: ZiaPost) => (post.choices ? post.answered === undefined && zia.state.posts.includes(post) : world.dialogues.asks(post.seq));
  const opensPhone = (post: ZiaPost) => open(post) && world.room.settings?.voices?.[post.who ?? 'zia']?.quiet !== true;

  /** TEL-2: opens the phone on the question asked as soon as R-01 stands still; puts it away when R-01 drives off, nothing left to answer. */
  function follow() {
    const busy = options.busy();
    if (busy || world.airborne) stillSince = undefined;
    else stillSince ??= world.seconds;
    if (asking && (!open(asking) || !phone.hidden)) asking = undefined;
    if (asking && network >= ZIA_ANSWER_NETWORK && stillSince !== undefined && world.seconds - stillSince >= STILL) {
      setPhone(true, asking.who ?? 'zia');
      asking = undefined;
      openedAlone = true;
    } else if (asking && stillSince !== undefined) options.wake();
    else if (openedAlone && busy === 'driving' && !phone.hidden && shown !== 'menu' && !waitsFor(shown)) setPhone(false);
  }

  /** Shows a conversation, or the menu of all of them. */
  function show(next: AiCastId | 'menu') {
    if (shown !== 'menu') drafts.set(shown, typingInput.value);
    shown = next;
    typingInput.value = next === 'menu' ? '' : drafts.get(next) ?? '';
    if (notifying && (next === 'menu' || next === (notifying.post.who ?? 'zia'))) notifying = undefined;
    phoneShown = '-';
    renderPhone();
    renderNotify();
    options.wake();
  }

  /**
   * Shows or puts away the phone; it does not open without her network (greg, answer 481). It opens on
   * the conversation of `who`, else on the menu (with a single AI, on hers).
   */
  function setPhone(open: boolean, who?: AiCastId) {
    if (open && zia.network(world.player) === 0) {
      wifi.dataset.refused = '';
      setTimeout(() => { delete wifi.dataset.refused; }, 600);
      return;
    }
    phone.hidden = !open;
    openedAlone = false;
    wifi.setAttribute('aria-expanded', String(open));
    notifyShown = '-';
    const all = contacts();
    show(open ? who ?? (all.length > 1 ? 'menu' : all[0] ?? 'zia') : shown);
  }
  wifi.onclick = () => setPhone(phone.hidden === true);
  notify.onclick = event => { if (event.target !== notifyClose) setPhone(true, notifying && (notifying.post.who ?? 'zia')); };
  notifyClose.onclick = () => { notifying = undefined; renderNotify(); };
  phoneClose.onclick = () => setPhone(false);
  phoneBack.onclick = () => show('menu');

  function picture(post: ZiaPost) {
    if (!post.image) return undefined;
    let canvas = pictures.get(post.seq);
    if (!canvas && paintArtwork) {
      canvas = paintArtwork(post.image, [4, 3], 'none', 160);
      canvas.className = 'zia-phone-picture';
      pictures.set(post.seq, canvas);
    }
    if (!canvas && !paintArtwork) {
      void import('../../rendering/surfaces/artworks').then(module => { paintArtwork = module.paintArtwork; phoneShown = '-'; options.wake(); });
    }
    return canvas;
  }

  /** Lot ALL-IA: the AIs who answer the player's words: those the level gave words to, and those whose dialogue waits for an answer. */
  function writable() {
    const asking = world.dialogues.awaits();
    return aiCastIds.filter(who => asking.includes(who) || listens(world.room.ziaKeywords, who));
  }

  /** Lot TEL-1: the menu, one row per AI: her face, her name, her last message, what is unread, whether she waits. */
  function renderMenu(all: readonly AiCastId[]) {
    phoneName.textContent = 'Messages';
    const count = unread();
    phoneMood.textContent = count ? `${plural(count, 'message')} à lire` : 'Tout est lu';
    menu.replaceChildren(...all.map(who => {
      const last = thread(who).at(-1);
      const fresh = unreadOf(who);
      const waits = waitsFor(who);
      const { name, role } = aiCast[who];
      const row = button('zia-phone-contact', [`Conversation avec ${name}`, ...(fresh ? [`${plural(fresh, 'message')} à lire`] : []), ...(waits ? ['attend ta réponse'] : [])].join(', '));
      row.dataset.ziaContact = who;
      row.dataset.unread = String(fresh);
      dress(row, who);
      const face = faces.get(who) ?? faceCanvas(40);
      faces.set(who, face);
      paintAvatar(face, who, faceOf(who), options.wake);
      const avatar = el('span', 'zia-avatar');
      avatar.append(face);
      const body = el('span', 'zia-contact-body');
      const mine = last?.replied?.split('\n').at(-1) ?? (last?.answered === undefined ? undefined : last.choices?.[last.answered]?.label);
      body.append(el('strong', 'zia-contact-name', name), el('span', 'zia-contact-last', mine ? `Toi : ${mine}` : last ? ziaText(last) || 'Image' : role));
      if (waits) body.append(el('span', 'zia-contact-waits', 'Attend ta réponse'));
      row.append(avatar, body);
      if (fresh) row.append(el('span', 'zia-badge', String(fresh)));
      row.onclick = () => show(who);
      const item = el('li', '');
      item.append(row);
      return item;
    }));
    phoneFoot.textContent = '';
  }

  function renderPhone() {
    const all = contacts();
    const posts = shown === 'menu' ? [] : thread(shown);
    if (phone.hidden !== true) for (const post of posts) read.add(post.seq);
    const last = posts.at(-1);
    const others = all.filter(who => who !== shown).reduce((sum, who) => sum + unreadOf(who), 0);
    const key = [shown, network, paintArtwork ? 1 : 0, others, writable().join(), last ? typed(last, ziaText(last)).length : 0,
      ...all.map(who => { const own = thread(who); return [who, zia.moodOf(who), zia.affectionOf(who), waitsFor(who), own.length, own.at(-1)?.seq, unreadOf(who), ...own.map(post => `${post.answered ?? ''}${post.replied ?? ''}`)].join(); })].join('|');
    if (key === phoneShown) return false;
    phoneShown = key;
    phone.dataset.shows = shown;
    phoneBars.innerHTML = bars(network);
    const inMenu = shown === 'menu';
    menu.hidden = !inMenu;
    list.hidden = inMenu;
    phoneAvatar.hidden = inMenu;
    phoneBack.hidden = inMenu || all.length < 2;
    phoneBack.dataset.unread = others ? String(others) : '';
    phoneBack.setAttribute('aria-label', others ? `Toutes les conversations, ${plural(others, 'message')} ailleurs` : 'Toutes les conversations');
    if (shown === 'menu') {
      for (const name of ['--zia-ink', '--zia-bg']) phone.style.removeProperty(name);
      delete phone.dataset.ai;
      typing.hidden = true;
      list.replaceChildren();
      renderMenu(all);
      return true;
    }
    menu.replaceChildren();
    const to = shown;
    dress(phone, to);
    phoneName.textContent = aiCast[to].name;
    paintAvatar(phoneFace, to, faceOf(to), options.wake);
    phoneMood.textContent = `${ZIA_MOODS[zia.moodOf(to)].label} · ♥ ${zia.affectionOf(to)}`;
    const canAnswer = network >= ZIA_ANSWER_NETWORK;
    list.replaceChildren(...posts.flatMap(post => {
      const items: HTMLElement[] = [];
      const item = el('li', 'zia-phone-message');
      item.dataset.seq = String(post.seq);
      if (post.who) item.dataset.who = post.who;
      item.append(words('zia-phone-text', post, post === last ? typed(post, ziaText(post)) : ziaText(post)));
      if (post.image) {
        const canvas = network >= ZIA_ANSWER_NETWORK ? picture(post) : undefined;
        item.append(canvas ?? el('span', 'zia-phone-nopicture', network >= ZIA_ANSWER_NETWORK ? 'Image en chargement…' : 'Image : réseau trop faible'));
      }
      if (post.asked) items.push(el('li', 'zia-phone-mine', post.asked));
      items.push(item);
      if (post.choices && post.answered !== undefined) items.push(el('li', 'zia-phone-mine', post.choices[post.answered]?.label ?? ''));
      else if (post.choices) {
        const row = el('li', 'zia-phone-choices');
        post.choices.forEach((choice, index) => {
          const pick = button('zia-phone-choice', canAnswer ? `Répondre « ${choice.label} »` : 'Réseau trop faible pour répondre', choice.label);
          pick.dataset.ziaChoice = `${post.seq}:${index}`;
          pick.disabled = !canAnswer;
          pick.onclick = () => options.answer(post.seq, index);
          row.append(pick);
        });
        items.push(row);
      }
      if (post.replied) items.push(...post.replied.split('\n').map(text => el('li', 'zia-phone-mine', text)));
      return items;
    }));
    typing.hidden = !(options.type && canAnswer && writable().includes(to));
    typingInput.placeholder = `Écrire à ${aiCast[to].name}…`;
    typingInput.setAttribute('aria-label', `Écrire à ${aiCast[to].name}`);
    typing.dataset.ziaType = to;
    phoneFoot.textContent = network === 0 ? `Aucun réseau : ${aiCast[to].name} ne peut parler que par un haut-parleur.`
      : network === 1 ? `Réseau faible : ${aiCast[to].name} écrit, mais on ne peut pas lui répondre.`
        : posts.length ? '' : 'Aucun message pour l’instant.';
    list.scrollTop = list.scrollHeight;
    return true;
  }

  function renderNotify() {
    const post = notifying?.post;
    const text = post ? typed(post, ziaText(post)) : '';
    const count = post ? unreadOf(post.who ?? 'zia') : 0;
    const key = post ? `${post.seq}|${text.length}|${count}|${network}` : '';
    if (key === notifyShown) return false;
    notifyShown = key;
    notify.hidden = !post;
    if (!post) return true;
    // Lot IA-3: the notification takes the colours of the AI that writes.
    const member = aiCast[post.who ?? 'zia'];
    dress(notify, member.id);
    notify.dataset.who = member.id;
    notifyNet.innerHTML = bars(network);
    notifyNet.dataset.level = String(network);
    notifyNet.title = network >= 0 ? `Réseau de ZIA : ${ZIA_NETWORK_WORDS[network as ZiaNetwork]}` : '';
    notifyText.textContent = text;
    if (post.symbol) notifyText.dataset.symbol = post.symbol;
    else delete notifyText.dataset.symbol;
    notifyName.textContent = count > 1 ? `${member.name} · ${count} messages` : member.name;
    speaking = member.id;
    notifyReply.hidden = !post.choices || post.answered !== undefined;
    return true;
  }

  function addBubble(post: ZiaPost) {
    const speaker = world.room.entities.find(entity => entity.id === post.speaker);
    if (!speaker) return;
    const text = ziaText(post);
    const node = el('div', 'zia-bubble');
    node.dataset.ziaBubble = String(post.seq);
    node.setAttribute('role', 'status');
    // Lot ZIA-NOEUDS-5: the face of who speaks, in the mood of her words, beside her name.
    const who = post.who ?? 'zia';
    const avatar = el('span', 'zia-avatar zia-bubble-avatar');
    const face = faceCanvas(40);
    avatar.append(face);
    const look = ZIA_MOODS[post.mood ?? zia.moodOf(who)].face;
    paintAvatar(face, who, look, options.wake);
    node.append(avatar, el('div', 'zia-bubble-body'));
    node.lastElementChild!.append(el('strong', 'zia-bubble-name', aiCast[who].name), words('zia-bubble-text', post, text));
    if (post.who) {
      node.dataset.who = post.who;
    }
    dress(node, who);
    bubbles.append(node);
    options.sound('zia-message', speaker.id);
    options.speak?.(post, speaker.id);
    const [x, y, z] = speaker.position;
    floating.push({ post, node, at: [x, y + Math.max(0.25, speaker.size[1] / 2 + 0.15), z], until: world.seconds + readSeconds(text, false), width: 0, height: 0 });
  }

  function placeBubbles() {
    if (!floating.length) return;
    const rect = host.getBoundingClientRect();
    for (let i = floating.length - 1; i >= 0; i--) {
      const item = floating[i]!;
      if (world.seconds > item.until) {
        item.node.remove();
        floating.splice(i, 1);
        continue;
      }
      // Lot ZIA-NOEUDS-5 (greg 2026-12-18): close to the speaker, stood out of it toward the player so
      // a speaker on a wall keeps its bubble in the room; drawn smaller farther away, always facing him.
      const dx = world.player[0] - item.at[0];
      const dz = world.player[2] - item.at[2];
      const far = Math.hypot(dx, dz);
      const out = far > 0.01 ? Math.min(BUBBLE_OUT, far / 2) / far : 0;
      const at = options.project([item.at[0] + dx * out, item.at[1], item.at[2] + dz * out]);
      const scale = Math.min(1.15, Math.max(0.75, 3 / Math.max(0.5, far)));
      // COMPLEXE-5 (docs/178): the speaker of an AI set to speak by the speakers is out of the picture:
      // her words stay readable, under the notification's place, without a tip.
      const pinned = !at && spokenAloud(item.post);
      if (item.node.hidden !== (!at && !pinned)) item.node.hidden = !at && !pinned;
      if (!at && !pinned) continue;
      // Its size changes with its scale and the width of the view: measured then only. Reading it
      // after a write makes the page lay itself out at once, at every image.
      const box = `${(at ? scale : 1).toFixed(2)}|${rect.width}`;
      if (item.box !== box) {
        item.box = box;
        item.node.style.setProperty('--zia-scale', box.slice(0, 4));
        item.width = item.node.offsetWidth;
        item.height = item.node.offsetHeight;
      }
      const { width, height } = item;
      if (!at) {
        if (item.node.dataset.side !== 'away') item.node.dataset.side = 'away';
        item.node.style.transform = `translate(${Math.round((rect.width - width) / 2)}px, 76px)`;
        continue;
      }
      // Above the speaker, or under it when it is near the top of the view; always inside the view.
      const half = width / 2;
      const x = Math.min(rect.width - half - 4, Math.max(half + 4, at[0] - rect.left));
      const y = at[1] - rect.top;
      const top = y - height - 6 >= 4 ? y - height - 6 : Math.min(rect.height - height - 4, y + 6);
      const side = top < y ? 'above' : 'below';
      if (item.node.dataset.side !== side) item.node.dataset.side = side;
      // The tip points at the speaker.
      item.node.style.setProperty('--tip', `${Math.round(Math.min(half * 2 - 14, Math.max(6, at[0] - rect.left - x + half - 6)))}px`);
      item.node.style.transform = `translate(${Math.round(x - half)}px, ${Math.round(top)}px)`;
    }
  }

  phone.hidden = true;
  wifi.setAttribute('aria-expanded', 'false');
  return {
    /** Once per drawn frame. Returns whether the page changed. */
    update() {
      let changed = false;
      const now = zia.network(world.player);
      if (now !== network) {
        if (network === 0 && now > 0) options.sound('zia-network');
        network = now;
        // The network is cut: the phone closes (no exchange without it).
        if (now === 0 && phone.hidden !== true) {
          phone.hidden = true;
          wifi.setAttribute('aria-expanded', 'false');
        }
        wifi.innerHTML = bars(now);
        wifi.dataset.level = String(now);
        // GRAPHISME-14: her picture is disturbed on a weak network (zia-ui.css).
        for (const place of [notify, phone]) place.toggleAttribute('data-weak', now <= 1 && !reducedAnimations());
        badge = -1;
        phoneShown = '-';
        changed = true;
      }
      // A message that waited for the network is announced when it comes, though its number is older.
      const said = `${zia.state.seq}|${zia.state.pending.length}`;
      if (said !== seen) {
        for (const post of zia.state.posts) {
          if (announced.has(post.seq)) continue;
          announced.add(post.seq);
          if (post.via === 'speaker') addBubble(post);
          else {
            options.sound('zia-message');
            options.speak?.(post);
            // The menu shows her on her row; her own conversation shows the message itself.
            if (phone.hidden || (shown !== 'menu' && !viewed(post.who ?? 'zia'))) {
              notifying = { post, until: world.seconds + readSeconds(ziaText(post), !!post.choices) };
              if (opensPhone(post)) asking = post;
            }
          }
        }
        seen = said;
        changed = true;
      }
      follow();
      if (notifying && (world.seconds > notifying.until || network === 0)) notifying = undefined;
      if (renderNotify()) changed = true;
      // Lot IA-3: the notification shows the face of the AI that writes, in her own mood.
      if (!notify.hidden) paintAvatar(notifyFace, speaking, faceOf(speaking), options.wake);
      if (!phone.hidden && renderPhone()) changed = true;
      // TEL-3: nothing is announced without network, the count comes back with it.
      const count = now > 0 ? unread() : 0;
      if (count !== badge) {
        // Lot TEL-1: the messages not read yet stay counted on the network icon once the notification is gone.
        badge = count;
        wifi.dataset.unread = count ? String(count) : '';
        wifi.title = `Réseau de ZIA : ${ZIA_NETWORK_WORDS[now]}${count ? ` — ${plural(count, 'message')} à lire` : ''} — ouvrir le téléphone (${keyCap('C')})`;
        wifi.setAttribute('aria-label', wifi.title);
        changed = true;
      }
      placeBubbles();
      options.expose(`${network}|${notify.hidden ? '' : 'notify'}|${phone.hidden ? '' : 'phone'}|${count}|${floating.length}`);
      return changed;
    },
    /**
     * VOIX-4 (greg 2026-12-25, slower voices): her words stay shown while she says them — the
     * notification or the bubble of message `seq` lasts at least `seconds` more, plus a short margin.
     */
    holdWhileSpoken(seq: number, seconds: number) {
      const until = world.seconds + seconds + 0.8;
      if (notifying?.post.seq === seq && notifying.until < until) notifying.until = until;
      for (const item of floating) if (item.post.seq === seq && item.until < until) item.until = until;
    },
    /** C: shows or puts away the phone. */
    togglePhone() { setPhone(phone.hidden === true); },
    get phoneOpen() { return phone.hidden !== true; },
    dispose() {
      wifi.remove();
      notify.remove();
      phone.remove();
      bubbles.remove();
    },
  };
}

export type ZiaUi = ReturnType<typeof mountZiaUi>;
