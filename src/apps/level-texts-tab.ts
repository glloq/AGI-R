import './level-texts.css';
import { aiCast, aiCastIds, type AiCastId } from '../content/ai-cast';
import {
  holdsText, levelTexts, lostValues, replaceWords, TEXT_KINDS, textFault, textMatches, withText, writtenText,
  type LevelText, type TextKind, type TextOpen,
} from '../content/level-texts';
import { spokenMemories } from '../content/spoken-values';
import { shownText, textWidth, unknownValues } from '../content/live-text';
import type { Room } from '../content/room';
import { rebuiltByPlan } from '../content/floor-plan';
import { button, el, field, hint } from './dom';
import { insertValueList } from './insert-value';

export interface LevelTextsHost {
  room(): Room | undefined;
  /** One step of undo; `plan`: the plan itself changed, its walls and lifts are written again. */
  commit(room: Room, plan: boolean): boolean;
  report(text: string): void;
  open(target: TextOpen): void;
}

interface Row { readonly item: LevelText; readonly node: HTMLElement; show(item: LevelText): void }

/** Words between braces the AIs' lines fill by themselves (`zia-answers.ts`, `zia-lines.ts`). */
const OWN_FIELDS = new Set(['fois', 'joueur', 'affection', 'dir']);

/**
 * « Textes » of the level settings (docs/231): all the player reads or hears, in one list, corrected
 * on the spot, searched, replaced; each source opens where it is edited. The tab keeps its nodes
 * between two drawings: a correction never moves the list under the author, and a text corrected
 * stays in view even when it no longer holds the words searched.
 */
export function mountLevelTexts(host: LevelTextsHost) {
  let kind: TextKind | undefined;
  let who: AiCastId | undefined;
  /** The texts found when the search was made: they stay until it changes. */
  let kept = new Set<string>();
  let rows = new Map<string, Row>();
  let shape = '';
  /** Refused corrections, still in their field. */
  const drafts = new Map<string, string>();
  /** The source opened last: the list comes back on it. */
  let left: string | undefined;

  const search = el('input', { type: 'search', placeholder: 'Un mot, une faute, un nom…' });
  search.dataset.textsSearch = '';
  const by = el('input', { type: 'text', placeholder: 'Le mot juste' });
  by.dataset.textsBy = '';
  const replace = button('Remplacer', () => replaceAll());
  replace.dataset.textsReplace = '';
  const speaker = el('select', {}, new Option('Tout le monde', ''), ...aiCastIds.map(id => new Option(aiCast[id].name, id)));
  speaker.dataset.textsWho = '';
  const kinds = el('div', { className: 'texts-kinds' });
  kinds.setAttribute('role', 'group');
  kinds.setAttribute('aria-label', 'Sortes de textes');
  const count = el('output', { className: 'texts-count' });
  count.dataset.textsCount = '';
  const list = el('div', {});
  list.dataset.textsList = '';
  const element = el('div', { className: 'level-texts' },
    el('div', { className: 'texts-tools' },
      el('div', { className: 'level-inline' }, field('Chercher', search), field('Remplacer par', by), replace, field('Qui parle', speaker)),
      el('div', { className: 'texts-line' }, kinds, count)),
    list);

  search.oninput = () => { kept.clear(); render(); };
  by.oninput = () => replaceState();
  speaker.onchange = () => { who = (speaker.value || undefined) as AiCastId | undefined; kept.clear(); render(); };

  const memories = () => host.room()?.memories ?? [];
  /** In what an AI says outside the reactions, some braces already have a meaning of their own (`{fois}`). */
  const memoriesOf = (item: LevelText) => item.kind === 'talk' && item.open.at !== 'reaction' ? spokenMemories(memories()) : memories();
  const shown = (item: LevelText) => shownText(item.text, memoriesOf(item));
  const inView = (item: LevelText) => (!kind || item.kind === kind) && (!who || item.who === who);

  function wanted(all: readonly LevelText[]) {
    const words = search.value.trim();
    const found = all.filter(item => inView(item) && (!words || kept.has(item.key) || drafts.has(item.key) || textMatches(shown(item), words) || textMatches(item.source, words)));
    kept = new Set(found.map(item => item.key));
    return found;
  }

  /** Writes a correction; the words refused stay in the field, with the reason under it. */
  function correct(item: LevelText, words: string): string | undefined {
    const room = host.room();
    if (!room) return 'Le niveau n’est pas ouvert.';
    if (!holdsText(room, item)) return 'Ce texte a changé entre-temps : rouvrez l’onglet.';
    const text = writtenText(item, words, memoriesOf(item));
    if (text === item.text) return undefined;
    const fault = textFault(item, text);
    if (fault) return fault;
    if (!write(room, [[item, text]])) return 'Refusé : le message en bas de la fenêtre dit pourquoi.';
    const lost = lostValues(item.text, text, memoriesOf(item));
    const before = unknownValues(item.text, memoriesOf(item));
    const unknown = unknownValues(text, memoriesOf(item)).filter(name => !OWN_FIELDS.has(name) && !before.includes(name));
    host.report(lost.length ? `Corrigé. La valeur ${lost.join(', ')} n’est plus dans ce texte (Ctrl+Z pour revenir).`
      : unknown.length ? `Corrigé. {${unknown[0]}} ne nomme aucune mémoire : le joueur lira ces accolades.`
        : `« ${item.source} » : texte corrigé.`);
    return undefined;
  }

  function write(room: Room, changes: readonly (readonly [LevelText, string])[]) {
    let next = changes.reduce((level, [item, text]) => withText(level, item, text), room);
    const plan = changes.some(([item]) => item.path[0] === 'floorPlan');
    // From the plan as it was: the names it gave to its walls and lifts follow the new ones.
    if (plan) next = rebuiltByPlan({ ...next, floorPlan: room.floorPlan }, next.floorPlan!);
    return host.commit(next, plan);
  }

  /** What « Remplacer » would change in the texts shown: exact words, never inside a value. */
  function replacements() {
    const words = search.value.trim();
    const changes: [LevelText, string][] = [];
    let times = 0, refused = 0;
    if (words) for (const { item } of rows.values()) {
      const { text, count: found } = replaceWords(shown(item), words, by.value);
      if (!found) continue;
      const stored = writtenText(item, text, memoriesOf(item));
      if (stored === item.text) continue;
      if (textFault(item, stored)) refused++;
      else { changes.push([item, stored]); times += found; }
    }
    return { changes, times, refused };
  }
  function replaceState() {
    const { times, refused } = by.value || search.value ? replacements() : { times: 0, refused: 0 };
    // Nothing written in its place: the word goes, and the button says so.
    replace.textContent = times ? `${by.value ? 'Remplacer' : 'Retirer'} (${times})` : 'Remplacer';
    replace.disabled = !times;
    replace.title = !search.value.trim() ? 'Écrivez d’abord le mot à chercher'
      : times ? 'Dans les textes montrés, en une seule étape d’annulation. Majuscules et accents comptent ; une valeur entre accolades n’est jamais touchée.'
        : refused ? 'Le texte obtenu serait trop long ou vide' : 'Ce mot n’est pas écrit exactement ainsi dans les textes montrés';
  }
  function replaceAll() {
    const room = host.room();
    const { changes, times, refused } = replacements();
    if (!room || !changes.length || !changes.every(([item]) => holdsText(room, item))) return;
    if (write(room, changes)) host.report(`${times} ${by.value ? 'remplacement(s)' : 'retrait(s)'} dans ${changes.length} texte(s) (Ctrl+Z pour revenir)${refused ? ` ; ${refused} texte(s) laissé(s) : trop longs ou vides après le changement` : ''}.`);
  }

  function rowOf(first: LevelText): Row {
    let item = first;
    const what = el('label', { className: 'texts-what', htmlFor: `texts-${first.key}` });
    const area = el('textarea', { id: `texts-${first.key}`, spellcheck: true, lang: 'fr', rows: 1 });
    const size = el('span', {});
    const side = el('span', { className: 'texts-side' }, size);
    const fault = el('p', { className: 'texts-fault', hidden: true });
    fault.setAttribute('role', 'alert');
    const node = el('div', { className: 'texts-row' }, what, area, side, fault);
    node.dataset.text = first.key;
    const measure = () => {
      const text = writtenText(item, area.value, memoriesOf(item));
      // A sign counts its longest line, a paper too; elsewhere the whole text.
      const lines = item.lines && Number.isFinite(item.lines.width) ? { now: Math.max(...text.split('\n').map(textWidth)), most: item.lines.width } : undefined;
      size.textContent = lines ? `ligne ${lines.now} / ${lines.most}` : `${text.length} / ${item.max}`;
      return text;
    };
    const say = (reason: string | undefined) => {
      fault.hidden = !reason;
      fault.textContent = reason ?? '';
      node.toggleAttribute('data-fault', Boolean(reason));
    };
    area.oninput = () => { const text = measure(); if (node.hasAttribute('data-fault')) say(textFault(item, text)); };
    area.onchange = () => {
      const reason = correct(item, area.value);
      if (reason) drafts.set(item.key, area.value); else drafts.delete(item.key);
      say(reason);
      render();
    };
    area.onkeydown = event => {
      if (event.key === 'Escape' && area.value !== shown(item)) {
        // Escape gives the text back first; pressed again, it closes the window.
        event.preventDefault();
        event.stopPropagation();
        drafts.delete(item.key);
        area.value = shown(item);
        say(undefined);
        measure();
      } else if (event.key === 'Enter' && !event.shiftKey && !item.lines && !event.isComposing) {
        // One line only: Enter writes it and goes to the next text.
        event.preventDefault();
        const areas = [...list.querySelectorAll('textarea')];
        const next = areas[areas.indexOf(area) + 1];
        if (next) next.focus(); else area.blur();
      }
    };
    const values = first.values ? insertValueList(() => area, () => memoriesOf(item), () => { measure(); area.dispatchEvent(new Event('change')); }) : undefined;
    if (values) side.append(values.node);
    return {
      get item() { return item; }, node,
      show(next) {
        item = next;
        values?.fill();
        what.replaceChildren();
        if (item.who) {
          const name = el('b', {}, aiCast[item.who].name);
          name.style.setProperty('--cast-ink', aiCast[item.who].ink);
          what.append(name, ' · ');
        }
        what.append(item.what);
        const words = drafts.get(item.key) ?? shown(item);
        if (document.activeElement !== area && area.value !== words) area.value = words;
        measure();
      },
    };
  }

  function render() {
    const room = host.room();
    if (!room) return;
    const all = levelTexts(room);
    for (const key of drafts.keys()) if (!all.some(item => item.key === key)) drafts.delete(key);
    const found = wanted(all);
    // The sorts of texts, with how many the level has.
    kinds.replaceChildren(...([undefined, ...Object.keys(TEXT_KINDS)] as (TextKind | undefined)[]).map(id => {
      const chip = button(id ? TEXT_KINDS[id] : 'Tout', () => { kind = id; kept.clear(); render(); kinds.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus(); });
      chip.append(' ', el('small', {}, String(all.filter(item => (!id || item.kind === id) && (!who || item.who === who)).length)));
      chip.setAttribute('aria-pressed', String(kind === id));
      chip.dataset.textsKind = id ?? 'all';
      return chip;
    }));
    count.textContent = !all.length ? '' : found.length === all.length ? `${all.length} textes` : `${found.length} sur ${all.length} textes`;
    // Same texts in the same places: only their words change.
    const next = JSON.stringify([memories().map(item => [item.id, item.label]), found.map(item => [item.key, item.group, item.source, item.kind])]);
    if (next !== shape) {
      shape = next;
      const old = rows;
      const active = document.activeElement instanceof HTMLTextAreaElement && list.contains(document.activeElement) ? document.activeElement : undefined;
      rows = new Map(found.map(item => [item.key, old.get(item.key) ?? rowOf(item)]));
      const nodes: Node[] = [];
      let box: HTMLElement | undefined, group = '', shownKind: TextKind | undefined;
      for (const item of found) {
        if (item.kind !== shownKind) {
          shownKind = item.kind;
          group = '';
          nodes.push(el('h3', { className: 'texts-kind' }, TEXT_KINDS[item.kind]));
        }
        if (item.group !== group) {
          group = item.group;
          const open = button('Ouvrir ›', () => leave(rows.get(item.key)!.item), 'Ouvre ce qui porte ce texte, là où il se règle. La liste vous attend ici.');
          open.dataset.textsOpen = item.group;
          box = el('section', { className: 'texts-source' }, el('header', {}, el('h4', {}, item.source), open));
          nodes.push(box);
        }
        const row = rows.get(item.key)!;
        // A conversation opens on the node of each of its texts.
        if (item.open.at === 'dialogue' && !row.node.querySelector('[data-texts-node]')) {
          const node = button('Nœud ›', () => leave(row.item), 'Ouvre la conversation dans ZIA, sur ce nœud');
          node.dataset.textsNode = item.open.node;
          row.node.querySelector('.texts-side')!.append(node);
        }
        box!.append(row.node);
      }
      list.replaceChildren(...(found.length ? nodes : [hint(all.length ? 'Aucun texte ne correspond.' : 'Ce niveau n’a encore aucun texte.')]));
      if (active?.isConnected) active.focus({ preventScroll: true });
    }
    for (const item of found) rows.get(item.key)!.show(item);
    replaceState();
  }

  function leave(item: LevelText) {
    left = item.key;
    host.open(item.open);
  }

  return {
    element,
    render,
    /** Only what this AI says (from her tab). */
    only(id: AiCastId) {
      who = id;
      speaker.value = id;
      kind = undefined;
      search.value = '';
      kept.clear();
      render();
    },
    /** The window is open again: back on the text whose source was opened. */
    arrive() {
      const row = left === undefined ? undefined : rows.get(left);
      left = undefined;
      if (!row) return;
      row.node.dataset.arrived = '';
      row.node.scrollIntoView({ block: 'center' });
      setTimeout(() => { delete row.node.dataset.arrived; }, 2500);
    },
  };
}
