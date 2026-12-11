import './zia-box.css';
import { consoleFaces, type FaceId } from '../content/console-faces';
import { paintFace } from '../rendering/console/face-painter';
import { ziaReach, type ZiaSupport } from '../runtime/zia-reach';
import type { World } from '../runtime/world';

/**
 * The message box of ZIA (lot Z-3, docs/72 ; greg 2026-12-10, answers 113 to 115): a messenger
 * window over the 3D view with three sizes — open (the conversation), header only (her face in a
 * round, « ZIA », the unread count, « – » and the red ✕), and closed. Closed, a floating round
 * button « Se connecter » appears while a speaker or a screen of hers is within reach. The player
 * can always open, reduce or close it; a new message reopens it reduced (she insists a little).
 * Loaded only in a room where ZIA has a support. Its DOM changes only when what it shows changes.
 */

export type ZiaBoxState = 'open' | 'header' | 'closed';

export interface ZiaMessage {
  readonly key: string;
  readonly text: string;
  /** Where it comes from: the speaker's name. */
  readonly from: string;
}

/** Messages kept in the conversation (the oldest go). */
const HISTORY = 20;
/** Seconds her face stays friendly after a message. */
const SMILE = 3;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') => {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
};

export function mountZiaBox(host: HTMLElement) {
  const box = el('section', 'zia-box');
  box.dataset.ziaWindow = '';
  box.setAttribute('aria-label', 'ZIA');
  const header = el('header', 'zia-box-header');
  const avatar = el('button', 'zia-box-avatar');
  avatar.type = 'button';
  avatar.dataset.ziaToggle = '';
  const face = document.createElement('canvas');
  face.width = 32;
  face.height = 32;
  avatar.append(face);
  const name = el('strong', 'zia-box-name', 'ZIA');
  const status = el('span', 'zia-box-status');
  const unreadBadge = el('span', 'zia-box-unread');
  unreadBadge.dataset.ziaUnread = '';
  const reduce = el('button', 'zia-box-reduce', '–');
  reduce.type = 'button';
  reduce.dataset.ziaReduce = '';
  reduce.title = 'Réduire à l’en-tête';
  reduce.setAttribute('aria-label', 'Réduire la fenêtre de ZIA');
  const close = el('button', 'zia-box-close', '✕');
  close.type = 'button';
  close.dataset.ziaClose = '';
  close.title = 'Fermer';
  close.setAttribute('aria-label', 'Fermer la fenêtre de ZIA');
  const titles = el('div', 'zia-box-titles');
  titles.append(name, status);
  header.append(avatar, titles, unreadBadge, reduce, close);
  const list = el('ol', 'zia-box-messages');
  list.setAttribute('role', 'log');
  box.append(header, list);
  const connect = el('button', 'zia-connect');
  connect.type = 'button';
  connect.dataset.ziaConnect = '';
  connect.title = 'Se connecter à ZIA';
  connect.setAttribute('aria-label', 'Se connecter à ZIA');
  const connectFace = document.createElement('canvas');
  connectFace.width = 32;
  connectFace.height = 32;
  const connectBadge = el('span', 'zia-box-unread');
  connect.append(connectFace, el('span', 'zia-connect-label', 'Se connecter'), connectBadge);
  // The little line towards the source of the sound (greg, answer 114).
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  line.classList.add('zia-line');
  const stroke = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.append(stroke);
  host.append(line, box, connect);

  let state: ZiaBoxState = 'closed';
  let unread = 0;
  let reach: ZiaSupport | undefined;
  let lastAt = -Infinity;
  let painted = '';
  const messages: ZiaMessage[] = [];

  function paint(target: HTMLCanvasElement, id: FaceId) {
    const g = target.getContext('2d');
    if (!g) return;
    g.fillStyle = '#041a0b';
    g.fillRect(0, 0, 32, 32);
    paintFace(g, consoleFaces[id], 16, 17, 11, '#a6ff3a');
  }

  function render() {
    box.dataset.state = state;
    box.hidden = state === 'closed';
    list.hidden = state !== 'open';
    reduce.hidden = state !== 'open';
    for (const badge of [unreadBadge, connectBadge]) {
      badge.hidden = unread === 0;
      badge.textContent = String(unread);
    }
    unreadBadge.title = `${unread} message${unread > 1 ? 's' : ''} non lu${unread > 1 ? 's' : ''}`;
    status.textContent = reach ? (reach.kind === 'speaker' ? `par « ${reach.label} »` : `sur « ${reach.label} »`) : 'hors de portée';
    avatar.title = state === 'open' ? 'Réduire à l’en-tête' : 'Ouvrir la conversation';
    avatar.setAttribute('aria-label', avatar.title);
    connect.hidden = state !== 'closed' || !reach;
  }

  function renderMessages() {
    list.replaceChildren(...messages.map(message => {
      const item = el('li', 'zia-box-message');
      item.append(el('span', 'zia-box-from', message.from), el('p', 'zia-box-text', message.text));
      return item;
    }));
    list.scrollTop = list.scrollHeight;
  }

  function setState(next: ZiaBoxState) {
    state = next;
    if (state === 'open') {
      unread = 0;
      renderMessages();
    }
    render();
  }

  avatar.onclick = () => setState(state === 'open' ? 'header' : 'open');
  reduce.onclick = () => setState('header');
  close.onclick = () => setState('closed');
  connect.onclick = () => setState('open');
  render();

  return {
    get state() { return state; },
    get unread() { return unread; },
    /** Forces a size (the player, or the logic of the level later). */
    show(next: ZiaBoxState) { setState(next); },
    /**
     * Once per drawn frame: the support in reach, new messages, the point of the screen the sound
     * comes from (relative to the host) while one is said, and the time. Returns whether a message
     * of a speaker in reach is shown in the box rather than as a subtitle (the box is open).
     */
    update(support: ZiaSupport | undefined, incoming: readonly ZiaMessage[], source: readonly [number, number] | undefined, seconds: number) {
      let changed = support?.id !== reach?.id;
      reach = support;
      for (const message of incoming) {
        messages.push(message);
        if (messages.length > HISTORY) messages.shift();
        lastAt = seconds;
        if (state === 'open') renderMessages();
        else {
          unread++;
          // She reopens the box, reduced (greg, answer 115).
          if (state === 'closed') state = 'header';
        }
        changed = true;
      }
      if (changed) render();
      const id: FaceId = !reach ? 'offline' : seconds - lastAt < SMILE ? 'friendly' : 'neutral';
      if (id !== painted) {
        painted = id;
        paint(face, id);
        paint(connectFace, id);
      }
      // The line from her face to the source, while it speaks and the box shows.
      const showLine = source !== undefined && state !== 'closed';
      line.classList.toggle('zia-line-on', showLine);
      if (showLine) {
        const hostRect = host.getBoundingClientRect();
        const a = avatar.getBoundingClientRect();
        stroke.setAttribute('x1', String(a.left + a.width / 2 - hostRect.left));
        stroke.setAttribute('y1', String(a.top + a.height / 2 - hostRect.top));
        stroke.setAttribute('x2', String(source[0]));
        stroke.setAttribute('y2', String(source[1]));
      }
      return state === 'open';
    },
    dispose() {
      box.remove();
      connect.remove();
      line.remove();
    },
  };
}

export function mountZiaAnnouncements(
  host: HTMLElement, supports: readonly ZiaSupport[], world: Pick<World, 'room' | 'player' | 'seconds'>,
  project: (point: ZiaSupport['position']) => readonly [number, number] | undefined,
  expose: (value: string) => void,
) {
  const box = mountZiaBox(host);
  const speakers = new Map(supports.filter(support => support.kind === 'speaker').map(support => [support.id, support]));
  const saying = new Set<string>();
  const noMessages: readonly ZiaMessage[] = [];
  return {
    update(current: ReturnType<World['announcements']>) {
      const plan = world.room.floorPlan;
      const robot = world.player;
      const reach = ziaReach(supports, robot, plan);
      let incoming: ZiaMessage[] | undefined;
      let nearby: Set<string> | undefined;
      let speaking: ZiaSupport | undefined;
      const keys = current.length ? new Set<string>() : undefined;
      for (const { entity, message } of current) {
        const support = speakers.get(entity.id);
        if (!support || !ziaReach([support], robot, plan)) continue;
        speaking ??= support;
        (nearby ??= new Set()).add(entity.id);
        const key = `${entity.id}|${message}`;
        keys?.add(key);
        if (!saying.has(key)) (incoming ??= []).push({ key, text: message, from: entity.label });
      }
      saying.clear();
      if (keys) for (const key of keys) saying.add(key);
      const seen = speaking && project(speaking.position);
      let source: [number, number] | undefined;
      if (seen) {
        const rect = host.getBoundingClientRect();
        source = [seen[0] - rect.left, seen[1] - rect.top];
      }
      const open = box.update(reach, incoming ?? noMessages, source, world.seconds);
      expose(`${box.state}|${box.unread}|${reach?.id ?? ''}`);
      return open && nearby ? current.filter(item => !nearby.has(item.entity.id)) : current;
    },
    dispose: box.dispose,
  };
}

export type ZiaAnnouncements = ReturnType<typeof mountZiaAnnouncements>;
