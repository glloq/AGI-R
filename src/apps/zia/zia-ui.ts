import './zia-ui.css';
import { consoleFaces, type FaceId } from '../../content/console-faces';
import { ZIA_ANSWER_NETWORK, ZIA_MOODS, ZIA_NETWORK_WORDS, type ZiaNetwork } from '../../content/zia';
import { paintFace } from '../../rendering/console/face-painter';
import type { ZiaPost } from '../../runtime/zia-memory';
import { aiCast, aiCastIds, type AiCastId } from '../../content/ai-cast';
import { entriesOf } from '../../content/zia-keywords';
import type { World } from '../../runtime/world';

/**
 * ZIA in the player's view (lots Z-3 to Z-7, docs/72 § 7; greg 2026-12-12):
 * - her notification at the top centre, opened by her when she writes (where R-01 has her network),
 *   folded away after the time to read it; a click opens the phone;
 * - the network icon in the player's corner, between the battery and the gear: her network where
 *   R-01 stands (no notification on entering it); a click opens the phone;
 * - the phone (T): the conversation, her answers to pick, her pictures; the only place to answer her;
 * - without network, a bubble in the 3D view by the speaker she speaks through: no shadow, no
 *   button, it only floats a few seconds.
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
  /** ZA-3: the player writes to her (only offered when the level has keywords). */
  /** ZA-3; lot ALL-IA: `to` is the AI of the cast the player writes to. */
  type?(text: string, to: AiCastId): void;
  /** A beep of ZIA; `from`: the speaker it comes out of (its reach and the walls on the way count, SO-U7). */
  sound(event: 'zia-message' | 'zia-network', from?: string): void;
  /** VOIX-1 (docs/109): says her words aloud in the voice of the AI that writes; `from` as for `sound`. */
  speak?(post: ZiaPost, from?: string): void;
  expose(value: string): void;
  /** Asks for a frame (a click changed what shows). */
  wake(): void;
}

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
  return post.text ?? '';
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
    if (!g) return;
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
  const notifyReply = button('zia-notify-reply', 'Répondre à ZIA (téléphone)', 'Répondre');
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
  phone.setAttribute('aria-label', 'Téléphone : conversation avec ZIA');
  phone.hidden = true;
  const phoneHead = el('header', 'zia-phone-head');
  const phoneFace = faceCanvas(40);
  const phoneAvatar = el('span', 'zia-avatar zia-avatar-big');
  phoneAvatar.append(phoneFace);
  const phoneTitles = el('div', 'zia-phone-titles');
  const phoneMood = el('span', 'zia-phone-mood');
  phoneTitles.append(el('strong', 'zia-phone-name', 'ZIA'), phoneMood);
  const phoneBars = el('span', 'zia-phone-bars');
  const phoneClose = button('zia-phone-close', 'Ranger le téléphone (C)', '✕');
  phoneHead.append(phoneAvatar, phoneTitles, phoneBars, phoneClose);
  const list = el('ol', 'zia-phone-list');
  list.setAttribute('role', 'log');
  const phoneFoot = el('p', 'zia-phone-foot');
  // ZA-3 (greg's answer 486): free words to her, where the level gives her keywords.
  const typing = el('form', 'zia-phone-type');
  typing.dataset.ziaType = '';
  const typingInput = el('input', 'zia-phone-input');
  typingInput.type = 'text';
  typingInput.maxLength = 120;
  typingInput.placeholder = 'Écrire à ZIA…';
  typingInput.setAttribute('aria-label', 'Écrire à ZIA');
  const typingSend = el('button', 'zia-phone-send', 'Envoyer');
  typingSend.type = 'submit';
  typing.append(typingInput, typingSend);
  // The game's keys must not drive R-01 while the player writes.
  typingInput.addEventListener('keydown', event => { event.stopPropagation(); if (event.key === 'Escape') typingInput.blur(); });
  typingInput.addEventListener('keyup', event => event.stopPropagation());
  typing.onsubmit = event => {
    event.preventDefault();
    const text = typingInput.value.trim();
    if (!text) return;
    typingInput.value = '';
    options.type?.(text, recipient());
  };
  typing.hidden = true;
  // Lot ALL-IA (greg 2026-12-20): every AI of the cast who has words to answer can be written to.
  const toRow = el('div', 'zia-phone-to');
  toRow.dataset.ziaToRow = '';
  toRow.hidden = true;
  /** The AI the player picked to write to (absent: the last one who wrote). */
  let chosenTo: AiCastId | undefined;
  phone.append(phoneHead, list, toRow, typing, phoneFoot);
  // ---- Bubbles by the speakers ---------------------------------------------------------------
  const bubbles = el('div', 'zia-bubbles');
  host.append(notify, phone, bubbles);

  let seen = options.said;
  let unread = 0;
  let network: ZiaNetwork | -1 = -1;
  let notifying: { post: ZiaPost; until: number } | undefined;
  /** The player closed the notice of messages waiting for the network (until the network comes back). */
  let dismissedWaiting = false;
  let notifyShown = '-';
  let phoneShown = '-';
  let painted = '';
  let notifyPainted = '';
  const floating: { post: ZiaPost; node: HTMLElement; at: readonly [number, number, number]; until: number }[] = [];
  /** Lot ZIA-NOEUDS-5: how far the bubble stands out of its speaker, toward the player (m). */
  const BUBBLE_OUT = 0.35;
  /** Pictures painted once per message, kept while the phone lists them. */
  const pictures = new Map<number, HTMLCanvasElement>();
  let paintArtwork: typeof import('../../rendering/surfaces/artworks').paintArtwork | undefined;

  const mood = () => zia.state.mood;
  /** COMPLEXE-5: said by an AI set to speak by the speakers (`settings.voices[who].speaker`). */
  const spokenAloud = (post: ZiaPost) => world.room.settings?.voices?.[post.who ?? 'zia']?.speaker === true;
  /** Lot IA-3: the AI whose message the notification shows. */
  let speaking: AiCastId = 'zia';
  const typed = (post: ZiaPost, text: string) => (network === 2 && post.via === 'network' ? text.slice(0, Math.max(1, Math.floor((world.seconds - post.at) * TYPING))) : text);

  /** Shows or puts away the phone; it does not open without her network (greg, answer 481). */
  function setPhone(open: boolean) {
    if (open && zia.network(world.player) === 0) {
      wifi.dataset.refused = '';
      setTimeout(() => { delete wifi.dataset.refused; }, 600);
      return;
    }
    phone.hidden = !open;
    wifi.setAttribute('aria-expanded', String(open));
    if (open) {
      unread = 0;
      notifying = undefined;
    }
    phoneShown = '-';
    notifyShown = '-';
    renderNotify();
    if (open) renderPhone();
    options.wake();
  }
  wifi.onclick = () => setPhone(phone.hidden === true);
  notify.onclick = event => { if (event.target !== notifyClose) setPhone(true); };
  notifyClose.onclick = () => { if (!notifying) dismissedWaiting = true; notifying = undefined; renderNotify(); };
  phoneClose.onclick = () => setPhone(false);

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

  /** Lot ALL-IA: the AIs who answer the player's words: those the level gave words to, and the one whose dialogue waits for an answer. */
  function writable() {
    const asking = world.dialogues.awaits();
    return aiCastIds.filter(who => who === asking || entriesOf(world.room.ziaKeywords, who).length > 0);
  }

  /** Who the player writes to: their pick, else the last AI who wrote (when she answers), else the first who does. */
  function recipient(): AiCastId {
    const can = writable();
    if (chosenTo && can.includes(chosenTo)) return chosenTo;
    const lastWho = zia.state.posts.filter(post => post.via === 'network').at(-1)?.who ?? 'zia';
    return can.includes(lastWho) ? lastWho : can[0] ?? 'zia';
  }

  function renderPhone() {
    // COMPLEXE-5 (docs/178): what an AI set to speak by the speakers said stays readable here.
    const posts = zia.state.posts.filter(post => post.via === 'network' || spokenAloud(post));
    const last = posts.at(-1);
    const to = recipient();
    const key = `${to}|${writable().join(',')}|${zia.moodOf(to)}|${zia.affectionOf(to)}|${network}|${mood()}|${zia.affection}|${posts.length}|${last?.seq ?? 0}|${posts.map(post => post.answered ?? '').join(',')}|${last ? typed(last, ziaText(last)).length : 0}|${paintArtwork ? 1 : 0}`;
    if (key === phoneShown) return false;
    phoneShown = key;
    phoneMood.textContent = `${to === 'zia' ? '' : `${aiCast[to].name} : `}${ZIA_MOODS[zia.moodOf(to)].label} · ♥ ${zia.affectionOf(to)} · réseau ${network >= 0 ? ZIA_NETWORK_WORDS[network as ZiaNetwork] : '?'}`;
    phoneBars.innerHTML = bars(network);
    const canAnswer = network >= ZIA_ANSWER_NETWORK;
    list.replaceChildren(...posts.flatMap(post => {
      const items: HTMLElement[] = [];
      const item = el('li', 'zia-phone-message');
      item.dataset.seq = String(post.seq);
      // Lot IA-3: a message of another AI says who wrote it.
      if (post.who) {
        const who = el('strong', 'zia-phone-who', aiCast[post.who].name);
        who.style.color = aiCast[post.who].ink;
        item.append(who);
        item.dataset.who = post.who;
      }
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
      return items;
    }));
    const can = writable();
    typing.hidden = !(options.type && canAnswer && can.length > 0);
    typingInput.placeholder = `Écrire à ${aiCast[to].name}…`;
    typingInput.setAttribute('aria-label', `Écrire à ${aiCast[to].name}`);
    typing.dataset.ziaType = to;
    toRow.hidden = typing.hidden || can.length < 2;
    toRow.replaceChildren(...(toRow.hidden ? [] : can.map(who => {
      const pick = button('zia-phone-to-pick', `Écrire à ${aiCast[who].name}`, aiCast[who].name);
      pick.dataset.ziaTo = who;
      pick.style.setProperty('--zia-ink', aiCast[who].ink);
      pick.setAttribute('aria-pressed', String(who === to));
      pick.onclick = () => { chosenTo = who; phoneShown = '-'; renderPhone(); typingInput.focus(); };
      return pick;
    })));
    phoneFoot.textContent = network === 0 ? 'Aucun réseau : ZIA ne peut parler que par un haut-parleur.'
      : network === 1 ? 'Réseau faible : ZIA écrit, mais on ne peut pas lui répondre.'
        : posts.length ? '' : 'Aucun message pour l’instant.';
    list.scrollTop = list.scrollHeight;
    return true;
  }

  function renderNotify() {
    const post = notifying?.post;
    const text = post ? typed(post, ziaText(post)) : '';
    // Without network, messages waiting for it: the compact notification, its network icon red (answer 482).
    const waiting = !post && network === 0 && !dismissedWaiting ? zia.state.pending.length : 0;
    const key = post ? `${post.seq}|${text.length}|${unread}|${network}` : waiting ? `waiting|${waiting}` : '';
    if (key === notifyShown) return false;
    notifyShown = key;
    notify.hidden = !post && !waiting;
    // Lot IA-3: the notification takes the colours of the AI that writes.
    const member = aiCast[post?.who ?? 'zia'];
    if (post?.who) notify.style.setProperty('--zia-ink', member.ink);
    else notify.style.removeProperty('--zia-ink');
    notify.dataset.who = member.id;
    notify.dataset.compact = String(!post);
    notifyNet.innerHTML = bars(network);
    notifyNet.dataset.level = String(network);
    notifyNet.title = network >= 0 ? `Réseau de ZIA : ${ZIA_NETWORK_WORDS[network as ZiaNetwork]}` : '';
    if (post) {
      notifyText.textContent = text;
      if (post.symbol) notifyText.dataset.symbol = post.symbol;
      else delete notifyText.dataset.symbol;
      const name = aiCast[post.who ?? 'zia'].name;
      notifyName.textContent = unread > 1 ? `${name} · ${unread} messages` : name;
      speaking = post.who ?? 'zia';
      notifyReply.hidden = !post.choices || post.answered !== undefined;
    } else if (waiting) {
      notifyName.textContent = 'ZIA';
      speaking = 'zia';
      delete notifyText.dataset.symbol;
      notifyText.textContent = waiting > 1 ? `${waiting} messages en attente du réseau` : 'Un message en attente du réseau';
      notifyReply.hidden = true;
    }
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
    if (who === 'zia') paint(face, look); else paintCast(face, who, look, () => options.wake());
    node.append(avatar, el('div', 'zia-bubble-body'));
    node.lastElementChild!.append(el('strong', 'zia-bubble-name', aiCast[who].name), words('zia-bubble-text', post, text));
    if (post.who) {
      node.style.setProperty('--zia-ink', aiCast[post.who].ink);
      node.dataset.who = post.who;
    }
    bubbles.append(node);
    options.sound('zia-message', speaker.id);
    options.speak?.(post, speaker.id);
    const [x, y, z] = speaker.position;
    floating.push({ post, node, at: [x, y + Math.max(0.25, speaker.size[1] / 2 + 0.15), z], until: world.seconds + readSeconds(text, false) });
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
      item.node.style.setProperty('--zia-scale', scale.toFixed(2));
      // COMPLEXE-5 (docs/178): the speaker of an AI set to speak by the speakers is out of the picture:
      // her words stay readable, under the notification's place, without a tip.
      const pinned = !at && spokenAloud(item.post);
      item.node.hidden = !at && !pinned;
      if (pinned) {
        item.node.dataset.side = 'away';
        item.node.style.setProperty('--zia-scale', '1');
        item.node.style.transform = `translate(${Math.round((rect.width - item.node.offsetWidth) / 2)}px, 76px)`;
      }
      if (!at) continue;
      // Above the speaker, or under it when it is near the top of the view; always inside the view.
      const height = item.node.offsetHeight;
      const half = item.node.offsetWidth / 2;
      const x = Math.min(rect.width - half - 4, Math.max(half + 4, at[0] - rect.left));
      const y = at[1] - rect.top;
      const top = y - height - 6 >= 4 ? y - height - 6 : Math.min(rect.height - height - 4, y + 6);
      item.node.dataset.side = top < y ? 'above' : 'below';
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
        if (now > 0) dismissedWaiting = false;
        // The network is cut: the phone closes (no exchange without it).
        if (now === 0 && phone.hidden !== true) {
          phone.hidden = true;
          wifi.setAttribute('aria-expanded', 'false');
        }
        wifi.innerHTML = bars(now);
        wifi.dataset.level = String(now);
        wifi.title = `Réseau de ZIA : ${ZIA_NETWORK_WORDS[now]} — ouvrir le téléphone (C)`;
        wifi.setAttribute('aria-label', wifi.title);
        phoneShown = '-';
        changed = true;
      }
      if (zia.state.seq !== seen) {
        for (const post of zia.state.posts) {
          if (post.seq <= seen) continue;
          if (post.via === 'speaker') addBubble(post);
          else {
            options.sound('zia-message');
            options.speak?.(post);
            if (phone.hidden) {
              unread++;
              notifying = { post, until: world.seconds + readSeconds(ziaText(post), !!post.choices) };
            }
          }
        }
        seen = zia.state.seq;
        changed = true;
      }
      if (notifying && (world.seconds > notifying.until || network === 0)) notifying = undefined;
      const face: FaceId = network === 0 ? 'offline' : ZIA_MOODS[mood()].face;
      if (face !== painted) {
        painted = face;
        paint(phoneFace, face);
      }
      // Lot IA-3: the notification shows the face of the AI that writes, in her own mood.
      const who = speaking;
      const notifyKey = `${who}|${who === 'zia' ? face : ZIA_MOODS[zia.moodOf(who)].face}`;
      if (notifyKey !== notifyPainted) {
        notifyPainted = notifyKey;
        if (who === 'zia') paint(notifyFace, face);
        else paintCast(notifyFace, who, ZIA_MOODS[zia.moodOf(who)].face, () => options.wake());
      }
      if (renderNotify()) changed = true;
      if (!phone.hidden && renderPhone()) changed = true;
      placeBubbles();
      options.expose(`${network}|${notify.hidden ? '' : 'notify'}|${phone.hidden ? '' : 'phone'}|${unread}|${floating.length}`);
      return changed;
    },
    /** T: shows or puts away the phone. */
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
