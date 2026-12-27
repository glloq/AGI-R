import './lab-status-bar.css';
import { labStampText } from '../loading/build-stamp';

/**
 * The Lab's status bar (lot LAB-1, greg 2026-12-16): one thin line along the bottom of the page,
 * seen in every atelier. Left, the last notice of the Lab (what the file line, the guide and the
 * view's messages said); centre, the help of what the pointer is over (a tool's title, read from
 * its `title` or `data-help`), first; right, the version (the build stamp, which then leaves its
 * floating corner). Nothing is polled: the notices are watched, the help follows the pointer.
 */
export function mountLabStatusBar(host: HTMLElement, sources: readonly string[] = ['[data-edit-status]', '[data-guide]', '[data-toast]', '[data-edit-message]']) {
  const bar = document.createElement('footer');
  bar.className = 'lab-status-bar';
  bar.dataset.statusBar = '';
  const notice = Object.assign(document.createElement('span'), { title: '' });
  notice.dataset.statusBarNotice = '';
  notice.setAttribute('role', 'status');
  const hover = document.createElement('span');
  hover.dataset.statusBarHover = '';
  const version = Object.assign(document.createElement('span'), { textContent: labStampText() });
  version.dataset.statusBarVersion = '';
  bar.append(notice, hover, version);
  document.body.append(bar);
  document.body.classList.add('has-lab-status-bar');

  // Notices: the last text written in one of the Lab's message places.
  const say = (text: string) => {
    const line = text.replace(/\s+/g, ' ').trim();
    if (!line || line === notice.textContent) return;
    notice.textContent = line;
    notice.title = line;
  };
  const watcher = new MutationObserver(records => {
    for (const record of records) {
      const element = record.target instanceof Element ? record.target : record.target.parentElement;
      const source = element?.closest(sources.join(','));
      if (source) say(source.textContent ?? '');
    }
  });
  for (const selector of sources) {
    for (const element of host.querySelectorAll(selector)) {
      watcher.observe(element, { childList: true, characterData: true, subtree: true });
      say(element.textContent ?? '');
    }
  }

  // Help under the pointer: the nearest element that explains itself.
  let shown: Element | undefined;
  const onOver = (event: PointerEvent) => {
    const target = event.target instanceof Element ? event.target.closest('[data-help], [title], [aria-label]') : null;
    if (target === shown) return;
    shown = target ?? undefined;
    const text = target ? target.getAttribute('data-help') || target.getAttribute('title') || (target.matches('button, [role="button"], [role="tab"]') ? target.getAttribute('aria-label') : '') || '' : '';
    hover.textContent = text;
    hover.title = text;
  };
  document.addEventListener('pointerover', onOver);
  return {
    element: bar,
    /** Writes a notice on the left (any part of the Lab). */
    say,
    dispose() {
      watcher.disconnect();
      document.removeEventListener('pointerover', onOver);
      document.body.classList.remove('has-lab-status-bar');
      bar.remove();
    },
  };
}
