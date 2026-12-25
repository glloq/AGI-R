import './edit-notice.css';

/** How long a line stays over the view (ms): a refusal says what to do instead, it stays longer. */
const SHOWN = 5000;
const REFUSED = 9000;
/** What the editor says after any change: nothing to read there. */
export const PLAIN_CHANGE = 'Niveau modifié. « Tester » le joue tel qu’il est maintenant.';

/** Writes a refusal in the editor's message line: the notice over the view marks it. */
export function refuse(line: HTMLElement, text: string) {
  line.dataset.kind = 'refused';
  line.textContent = text;
}

/**
 * What the editor answers, over the view where the author is looking (FINITION-1, docs/190). The line
 * itself ends the inspector, below what a 1366 × 768 screen shows: an object refused by the
 * place it was dropped on seemed to vanish for no reason.
 */
export function mountEditNotice(stage: HTMLElement, line: HTMLElement) {
  const notice = document.createElement('p');
  notice.className = 'edit-notice';
  notice.dataset.editNotice = '';
  notice.dataset.editOnly = '';
  // The line it copies is already read aloud (role « status »).
  notice.setAttribute('aria-hidden', 'true');
  notice.title = 'Cliquer pour fermer';
  notice.hidden = true;
  stage.append(notice);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const hide = () => {
    clearTimeout(timer);
    notice.hidden = true;
  };
  notice.onclick = hide;
  const watcher = new MutationObserver(() => {
    const refused = line.dataset.kind === 'refused';
    delete line.dataset.kind;
    const text = line.textContent.trim();
    if (!text || text === PLAIN_CHANGE) return hide();
    notice.textContent = text;
    notice.dataset.kind = refused ? 'refused' : 'done';
    notice.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(hide, refused ? REFUSED : SHOWN);
  });
  watcher.observe(line, { childList: true, characterData: true, subtree: true });
  return { dispose() { hide(); watcher.disconnect(); notice.remove(); } };
}
