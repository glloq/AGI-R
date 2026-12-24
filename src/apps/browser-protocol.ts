import type { Room } from '../content/room';
import { browserStyles } from '../content/room';

/**
 * Browser Protocol (docs/33-modal-reglages-niveau.md § 4): fictional logs of a former R-01
 * installation written to the browser console, and game cookies, when the room becomes playable
 * or when an entity's output changes. Write only: the game never reads them back, so the World,
 * the save, the replay and the room fingerprint are untouched. Imported only by levels that
 * declare it; no work per frame.
 */
export type BrowserProtocol = NonNullable<NonNullable<Room['settings']>['browserProtocol']>;
export type BrowserMessage = BrowserProtocol['console'][number];
export type BrowserCookie = BrowserProtocol['cookies'][number];
type Style = typeof browserStyles[number];

/** Fixed console styles: never author CSS (`background:url(…)` would make the console fetch it). */
export const BROWSER_STYLES: Readonly<Record<Style, string>> = {
  plain: '',
  terminal: 'color:#c6ff18;background:#070e09;font-family:monospace;padding:2px 6px',
  warning: 'color:#ffcf5a;font-family:monospace;font-weight:bold',
  glitch: 'color:#ff5ab4;font-family:monospace;letter-spacing:2px;text-shadow:1px 0 #5af0ff',
};

export const browserStyleLabels: Readonly<Record<Style, string>> = {
  plain: 'Simple', terminal: 'Terminal (vert)', warning: 'Alerte (jaune)', glitch: 'Parasité (rose)',
};

/** Where the protocol writes; tests and the Studio preview pass their own. */
export type BrowserSink = {
  log(level: BrowserMessage['level'], format: string, css: string): void;
  cookie(assignment: string): void;
};

export const browserSink: BrowserSink = {
  log: (level, format, css) => console[level](format, css),
  cookie: assignment => { document.cookie = assignment; },
};

/** The console format of a message: `%c` styling, author `%` kept literal. */
export function consoleFormat(text: string) {
  return `%c${text.replaceAll('%', '%%')}`;
}

/** `Path` limits the cookie to the game (on *.github.io, other projects of the account share the domain). */
export function cookieAssignment(cookie: Pick<BrowserCookie, 'name' | 'value' | 'maxAgeDays'>, path: string, secure: boolean) {
  const parts = [`${cookie.name}=${cookie.value}`, `Path=${path}`, 'SameSite=Strict'];
  if (cookie.maxAgeDays) parts.push(`Max-Age=${cookie.maxAgeDays * 86400}`);
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function createBrowserProtocol(protocol: BrowserProtocol, options: { path: string; secure: boolean; sink?: BrowserSink }) {
  const sink = options.sink ?? browserSink;
  /** Each message and cookie is written once per attempt of the room. */
  const done = new Set<string>();
  const write = (item: BrowserMessage | BrowserCookie) => {
    if ('text' in item) sink.log(item.level, consoleFormat(item.text), BROWSER_STYLES[item.style]);
    else sink.cookie(cookieAssignment(item, options.path, options.secure));
  };
  const items = [...protocol.console, ...protocol.cookies];
  const fire = (match: (item: BrowserMessage | BrowserCookie) => boolean) => {
    for (const item of items) {
      if (done.has(item.id) || !match(item)) continue;
      done.add(item.id);
      write(item);
    }
  };
  return {
    /** The room is playable (first frame on screen). */
    enter() { fire(item => item.on.type === 'enter'); },
    /** A logic output changed (World events, end of tick). */
    signal(entity: string, value: boolean | number) {
      if (typeof value !== 'boolean') return;
      fire(item => item.on.type === 'signal' && item.on.entity === entity && item.on.value === value);
    },
    /** Studio preview: writes one item now, whatever its trigger. */
    write,
  };
}

/** Base path of the game (`/AGI-R/` on the site, the folder of an exported game, whose build is relative). */
export const gamePath = () => new URL(import.meta.env.BASE_URL, location.href).pathname;

/** Names of the game cookies present for this page (`agi-r-…`). */
export function gameCookies(source = document.cookie) {
  return source.split(';').map(part => part.trim()).filter(part => part.startsWith('agi-r-')).map(part => {
    const index = part.indexOf('=');
    return { name: index < 0 ? part : part.slice(0, index), value: index < 0 ? '' : part.slice(index + 1) };
  });
}

/** Deletes every game cookie of the Browser Protocol (Studio button). */
export function clearGameCookies(path = gamePath(), sink: BrowserSink = browserSink, source = document.cookie) {
  const names = gameCookies(source).map(cookie => cookie.name);
  for (const name of names) sink.cookie(`${name}=; Path=${path}; Max-Age=0; SameSite=Strict`);
  return names.length;
}
