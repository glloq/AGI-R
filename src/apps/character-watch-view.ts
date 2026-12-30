import './character-watch.css';
import type { CharacterWatch, WatchLine } from './character-watch';
import { button, el } from './dom';

const clock = (seconds: number) => `${seconds.toFixed(1).replace('.', ',')} s`;

/**
 * What a character does, sees and answers, line by line (docs/238 § 7): the same under « Essayer » and beside
 * a test. `open`: a line opens the movement or the reaction it is about.
 */
export function watchView(open?: (kind: WatchLine['kind'], id: string) => void) {
  const now = el('p', { className: 'watch-now' }), sees = el('p', { className: 'hint' }), log = el('ol', { className: 'watch-log' });
  const quiet = el('p', { className: 'watch-quiet', hidden: true }), waits = el('div', { className: 'watch-waits' });
  now.dataset.watchNow = '';
  sees.dataset.watchSees = '';
  log.dataset.watchLog = '';
  quiet.dataset.watchQuiet = '';
  waits.dataset.watchWaits = '';
  let shown: CharacterWatch | undefined, drawn = -1, held = '';
  return {
    now, sees, log, quiet, waits,
    /** `silence`: why nothing comes of it; `state`: said in place of what it does. */
    draw(watch: CharacterWatch, { silence, state }: { readonly silence?: string | undefined; readonly state?: string | undefined } = {}) {
      const { move, mode, seconds } = watch.now;
      const line = state ?? `${clock(watch.world.seconds)} · ${move}${seconds > 1 ? `, depuis ${clock(seconds)}` : ''}${mode === undefined ? '' : ` · « ${mode} »`}`;
      if (now.textContent !== line) now.textContent = line;
      sees.textContent = watch.sees();
      quiet.textContent = silence ?? '';
      quiet.hidden = !silence;
      const back = watch.waiting().filter(({ why }) => why !== undefined).map(({ reaction, when, why }) => `« ${reaction.label} », quand ${when} : ${why}.`);
      if (shown !== watch || back.join('\n') !== held) {
        held = back.join('\n');
        waits.replaceChildren(...(back.length ? [el('h3', {}, 'Ce qui le retient'), ...back.map(text => el('p', {}, text))] : []));
      }
      if (shown === watch && watch.revision === drawn) return;
      shown = watch;
      drawn = watch.revision;
      log.replaceChildren(...watch.lines.map(({ at, kind, text, id }) => {
        const name = id === undefined || !open ? el('span', {}, text) : button(text, () => open(kind, id), kind === 'plays' || kind === 'refuses' ? 'Voir cette réaction dans Orchestrer' : 'Ouvrir ce mouvement');
        const item = el('li', {}, el('small', {}, clock(at)), name);
        item.dataset.kind = kind;
        if (id !== undefined) item.dataset.about = id;
        return item;
      }));
      log.scrollTop = log.scrollHeight;
    },
  };
}
