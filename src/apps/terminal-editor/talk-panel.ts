import { aiCast, type AiCastId } from '../../content/ai-cast';
import { normalizeWords, wordFamilies } from '../../content/zia-answers';
import { ZIA_KEYWORD_LIMITS, type TalkLines, type ZiaKeyword, type ZiaKeywords, type ZiaTalk } from '../../content/zia-keywords';
import { ruleOf, TALK_TONES, talkLabel, talkLines, type TalkTheme, type TalkTone, type TalkVoice } from '../../content/talk/base';
import { ALWAYS, TALK_GROUPS, talkCount } from '../../content/talk/groups';
import { families } from '../../runtime/families';
import type { Memory } from '../../content/reactions';
import { spokenValues } from '../insert-value';
import { button, h, lines } from './dom';
import { omit } from './exchanges';

/**
 * « Base de discussion » of « Quand le joueur écrit » (docs/192, greg 2026-12-25): one switch gives an
 * AI her answers to fifty subjects, in her voice and by her mood. A subject opens to be rewritten,
 * dropped, or turned into a keyword of the level (a condition, a message to the logic). Only what
 * the author changes is written in the level.
 */

/** Her own lines, once the Lab has loaded its systems. */
export const voiceOf = (who: AiCastId): TalkVoice | undefined => families.loaded(`talk_${who}`)?.talk;

/** The mending of the player's slips, as the game loads it: in a level with a base of conversation. */
export const mendOf = (keywords: ZiaKeywords | undefined) => keywords?.talk && families.loaded('talk_typos')?.mend;

/** What stays as it was from one drawing to the next. */
const open = new Set<string>();
let search = '';

const KEPT = (who: AiCastId) => `agi-r-lab-talk-${who}`;
function kept(who: AiCastId): ZiaTalk | undefined {
  try { return JSON.parse(localStorage.getItem(KEPT(who)) ?? 'null') as ZiaTalk ?? undefined; } catch { return undefined; }
}

const tones = Object.keys(TALK_TONES) as TalkTone[];

export interface TalkPanel {
  readonly current: ZiaKeywords;
  readonly who: AiCastId;
  /** Those her lines may show (VALEURS-2). */
  readonly memories: readonly Memory[];
  save(next: ZiaKeywords, done?: string): void;
  report(text: string): void;
  /** Adds a keyword of the level for this AI, from one of her subjects. */
  keyword(entry: Omit<ZiaKeyword, 'id'>, base: string, done: string): void;
}

export function renderTalk({ current, who, memories, save, report, keyword }: TalkPanel) {
  const { name } = aiCast[who];
  const talk = current.talk?.[who];
  const voice = voiceOf(who);
  const set = (next: ZiaTalk | undefined, done?: string) => {
    const all = { ...current.talk };
    if (next) all[who] = next; else delete all[who];
    save(Object.keys(all).length ? { ...current, talk: all } : omit(current, 'talk'), done);
  };
  const box = h('section', { className: 'zia-talk' });
  box.dataset.ziaTalk = who;
  const on = h('input', { type: 'checkbox', checked: talk !== undefined });
  on.dataset.ziaTalkOn = who;
  on.dataset.termKey = `talk.on.${who}`;
  // Switched off then on by mistake: one undo brings back what was rewritten.
  on.onchange = () => (on.checked ? set({}, `${name} répond maintenant à ${talkCount} sujets, dans sa voix. Essayez-la à droite.`) : set(undefined, `Base de discussion de ${name} éteinte (Annuler la rend avec ses réglages).`));
  box.append(h('label', { className: 'zia-talk-switch' }, on, h('b', { textContent: ` Base de discussion de ${name}` })),
    h('p', { className: 'term-hint', textContent: `${name} répond d’elle-même à ${talkCount} sujets (politesse, sentiments, le niveau, bavardage), selon son humeur, son affection et ce qu’elle a déjà entendu. Vos mots-clés, plus bas, répondent toujours en premier.` }));
  if (!talk || !voice) return box;

  const off = new Set(talk.off ?? []);
  const words = wordFamilies(current);
  const setLines = (theme: TalkTheme, tone: TalkTone, value: readonly string[] | undefined) => {
    const mine: Partial<Record<TalkTone, readonly string[]>> = { ...talk.lines?.[theme] };
    if (value) mine[tone] = value; else delete mine[tone];
    const all: Record<string, unknown> = { ...talk.lines };
    if (Object.keys(mine).length) all[theme] = mine; else delete all[theme];
    set({ ...omit(talk, 'lines'), ...(Object.keys(all).length ? { lines: all as NonNullable<ZiaTalk['lines']> } : {}) }, value ? `« ${talkLabel(theme)} » réécrit pour ce niveau.` : `${name} reprend ses phrases sur « ${talkLabel(theme)} ».`);
  };

  const row = (theme: TalkTheme) => {
    const label = talkLabel(theme);
    const family = words.find(item => item.id === theme);
    const rewritten = talk.lines?.[theme] as TalkLines | undefined;
    const use = h('input', { type: 'checkbox', checked: !off.has(theme), disabled: ALWAYS.has(theme) });
    use.setAttribute('aria-label', `${name} répond à « ${label} »`);
    use.dataset.ziaTalkUse = theme;
    use.dataset.termKey = `talk.use.${theme}`;
    use.onchange = () => {
      const next = use.checked ? [...off].filter(id => id !== theme) : [...off, theme];
      set({ ...omit(talk, 'off'), ...(next.length ? { off: next } : {}) }, use.checked ? `${name} répond de nouveau à « ${label} ».` : `${name} n’a plus de réponse propre à « ${label} ».`);
    };
    const details = h('details', { className: 'zia-talk-row', open: open.has(theme) });
    details.dataset.ziaTalkTheme = theme;
    if (off.has(theme)) details.dataset.off = '';
    const sample = talkLines(voice, talk, theme, 'warm')![0]!;
    details.append(h('summary', {}, h('b', { textContent: label }), h('span', { textContent: ` « ${sample} »` }), rewritten ? h('small', { textContent: ' réécrit' }) : ''));
    const fill = () => {
      if (details.childElementCount > 1) return;
      const body = h('div', { className: 'zia-talk-body' });
      if (family) body.append(h('p', { className: 'term-hint', textContent: `Le joueur écrit : ${family.words.slice(0, 14).join(', ')}${family.words.length > 14 ? '…' : ''}. Ajoutez vos mots dans « Familles de mots », plus bas.` }));
      for (const tone of tones) {
        const own = rewritten?.[tone];
        const hers = voice.lines[theme][tone];
        const area = h('textarea', { rows: Math.max(1, Math.min(4, (own ?? hers ?? ['']).length)), value: (own ?? hers ?? []).join('\n'), placeholder: 'comme « calme »' });
        area.setAttribute('aria-label', `${label}, ${TALK_TONES[tone]} (une réponse par ligne)`);
        area.dataset.ziaTalkLines = `${theme}.${tone}`;
        area.dataset.termKey = `talk.${theme}.${tone}`;
        area.onchange = () => {
          const list = lines(area.value).map(item => item.slice(0, 200)).slice(0, ZIA_KEYWORD_LIMITS.replies);
          // Emptied, or written back as it was: her own lines.
          setLines(theme, tone, list.length && list.join('\n') !== (hers ?? []).join('\n') ? list : undefined);
        };
        const values = spokenValues(area, memories);
        body.append(h('label', { className: 'zia-talk-tone' }, h('span', { textContent: TALK_TONES[tone] }), area), values);
      }
      const tools = h('div', { className: 'zia-add-bar' });
      if (rewritten) tools.append(button('Rendre ses phrases', () => set({ ...omit(talk, 'lines'), ...(Object.keys(talk.lines ?? {}).length > 1 ? { lines: omit(talk.lines!, theme) } : {}) }, `${name} reprend ses phrases sur « ${label} ».`), 'Oublier ce que vous avez réécrit ici', { ziaTalkReset: theme }));
      if (family) {
        const rule = ruleOf(theme);
        const mood = rule.mood === 'pleased' ? voice.pleased : rule.mood;
        const affection = Math.round((rule.by ?? 0) * voice.heart);
        tools.append(button('En faire un mot-clé', () => {
          const [text, ...replies] = talkLines(voice, talk, theme, 'warm')!;
          keyword({ words: [], families: [theme], text: text!, ...(replies.length ? { replies } : {}), ...(mood ? { mood } : {}), ...(affection ? { affection } : {}) },
            theme, `Mot-clé « ${label} » ajouté : il passe avant la base. Réglez-y une condition ou un message pour Orchestrer.`);
        }, 'Pour une condition, ou pour que cette phrase du joueur agisse dans le niveau', { ziaTalkKeyword: theme }));
      }
      body.append(tools);
      details.append(body);
    };
    details.ontoggle = () => { if (details.open) { open.add(theme); fill(); } else open.delete(theme); };
    if (details.open) fill();
    return h('li', {}, use, details);
  };

  const groups = h('div', { className: 'zia-talk-groups' });
  const draw = () => {
    const wanted = normalizeWords(search);
    const found = (theme: TalkTheme) => !wanted || [talkLabel(theme), ...(words.find(item => item.id === theme)?.words ?? []), ...tones.flatMap(tone => talkLines(voice, talk, theme, tone) ?? [])]
      .some(text => normalizeWords(text).includes(wanted));
    groups.replaceChildren(...TALK_GROUPS.flatMap(group => {
      const themes = group.themes.filter(found);
      if (!themes.length) return [];
      const changed = themes.filter(theme => off.has(theme) || talk.lines?.[theme]).length;
      const key = `group ${group.label}`;
      const section = h('details', { className: 'zia-talk-group', open: wanted !== '' || open.has(key) },
        h('summary', {}, h('b', { textContent: group.label }), h('small', { textContent: ` ${themes.length} sujet${themes.length > 1 ? 's' : ''}${changed ? ` · ${changed} modifié${changed > 1 ? 's' : ''}` : ''}` })),
        h('ul', {}, ...themes.map(row)));
      section.dataset.ziaTalkGroup = group.label;
      section.ontoggle = () => { if (wanted) return; if (section.open) open.add(key); else open.delete(key); };
      return [section];
    }));
    if (!groups.childElementCount) groups.append(h('p', { className: 'term-hint', textContent: 'Aucun sujet ne contient ce mot.' }));
  };
  const seek = h('input', { type: 'search', value: search, placeholder: 'Chercher un sujet, un mot, une phrase…' });
  seek.setAttribute('aria-label', 'Chercher dans la base de discussion');
  seek.dataset.ziaTalkSearch = '';
  seek.oninput = () => { search = seek.value; draw(); };
  draw();

  const keep = button('Garder pour mes autres niveaux', () => {
    try { localStorage.setItem(KEPT(who), JSON.stringify(talk)); report(`Les réglages de ${name} sont gardés dans ce navigateur : « Reprendre » les pose dans un autre niveau.`); } catch { report('Ce navigateur refuse de garder les réglages.'); }
  }, `Garder dans ce navigateur ce que vous avez réécrit ou coupé pour ${name}`, { ziaTalkKeep: who });
  keep.disabled = !talk.lines && !talk.off;
  const again = kept(who);
  const take = button('Reprendre mes réglages gardés', () => again && set(again, `Réglages gardés de ${name} posés dans ce niveau.`), 'Remplace les réglages de cette base dans ce niveau', { ziaTalkTake: who });
  take.disabled = !again;
  box.append(h('div', { className: 'zia-add-bar' }, seek, keep, take), groups);
  return box;
}
