import type { Room } from '../../content/room';
import { ZIA_INTENTS, ZIA_MOODS, ziaIntents, ziaMoods, type ZiaMood } from '../../content/zia';
import { COMMON_KEYWORDS, matchKeyword, ZIA_FALLBACK, ZIA_KEYWORD_LIMITS, type ZiaKeyword, type ZiaKeywords } from '../../content/zia-keywords';
import { uniqueId } from '../../content/terminal-nodes';
import { button, choice, field, h, input } from './dom';
import { AFFECTION_CHOICES, omit, type ExchangesHost } from './exchanges';

/**
 * « Mots-clés » of the atelier ZIA (lot ZA-3, greg's answer 486): what she answers to the words the
 * player writes on the phone. Centre, the entries in order (the first that fits answers) and her
 * answer when none does; right, a box to try a sentence as the player would.
 */
export function renderKeywords(host: ExchangesHost, panel: HTMLElement, settings: HTMLElement) {
  const room = host.room();
  if (!room) return;
  const current: ZiaKeywords = room.ziaKeywords ?? { entries: [] };
  const save = (next: ZiaKeywords, done?: string) => {
    const now = host.room();
    if (!now) return;
    const candidate = { ...now, ziaKeywords: next } as Room;
    if (!next.entries.length && next.fallback === undefined) delete (candidate as { ziaKeywords?: unknown }).ziaKeywords;
    if (host.commit(candidate) && done) host.report(done);
  };
  const setEntry = (index: number, entry: ZiaKeyword, done?: string) => save({ ...current, entries: current.entries.map((item, at) => (at === index ? entry : item)) }, done);
  const full = current.entries.length >= ZIA_KEYWORD_LIMITS.entries;

  const rows = current.entries.map((entry, index) => {
    const key = `kw.${entry.id}`;
    const words = input(entry.words.join(', '), value => {
      const list = value.split(',').map(word => word.trim().slice(0, ZIA_KEYWORD_LIMITS.word)).filter(Boolean).slice(0, ZIA_KEYWORD_LIMITS.words);
      if (list.length) setEntry(index, { ...entry, words: list });
    }, 'text', 'Mots du joueur (séparés par des virgules)', `${key}.words`);
    words.dataset.ziaKeywordWords = entry.id;
    const kind = choice([['text', 'écrit'], ['say', 'réplique type']], entry.text !== undefined ? 'text' : 'say', value => {
      const rest = omit(entry, 'text', 'say');
      setEntry(index, value === 'text' ? { ...rest, text: 'D’accord.' } : { ...rest, say: 'chat' });
    }, 'Réponse de ZIA', `${key}.kind`);
    const answer = entry.text !== undefined
      ? input(entry.text, value => { const text = value.trim().slice(0, 200); if (text) setEntry(index, { ...entry, text }); }, 'text', 'Ce que répond ZIA', `${key}.text`)
      : choice([...ziaIntents.map(intent => [intent, ZIA_INTENTS[intent]] as const), ...(room.ziaReplies ?? []).map(reply => [reply.id, reply.label] as const)], entry.say,
        value => setEntry(index, { ...entry, say: value }), 'Réplique type', `${key}.say`);
    answer.dataset.ziaKeywordAnswer = entry.id;
    const mood = choice([['', 'humeur inchangée'], ...ziaMoods.map(item => [item, ZIA_MOODS[item].label] as const)], entry.mood ?? '', value => {
      const rest = omit(entry, 'mood');
      setEntry(index, value ? { ...rest, mood: value as ZiaMood } : rest);
    }, 'Humeur', `${key}.mood`);
    const affection = choice(AFFECTION_CHOICES, String(entry.affection ?? 0), value => {
      const rest = omit(entry, 'affection');
      setEntry(index, Number(value) ? { ...rest, affection: Number(value) } : rest);
    }, 'Affection de ZIA', `${key}.affection`);
    const send = input(entry.send ?? '', value => {
      const rest = omit(entry, 'send');
      const clean = value.trim();
      if (!clean) setEntry(index, rest);
      else if (/^[a-z][a-z0-9-]{0,62}$/.test(clean)) setEntry(index, { ...rest, send: clean });
      else host.report('Un message : lettres minuscules, chiffres et tirets.');
    }, 'text', 'Message envoyé à la logique (facultatif)', `${key}.send`);
    send.placeholder = 'message (facultatif)';
    const move = (by: -1 | 1) => {
      const to = index + by;
      if (to < 0 || to >= current.entries.length) return;
      const list = [...current.entries];
      const [item] = list.splice(index, 1);
      list.splice(to, 0, item!);
      save({ ...current, entries: list });
    };
    const card = h('li', { className: 'zia-keyword' },
      h('div', { className: 'zia-keyword-words' }, h('b', { textContent: 'Le joueur écrit' }), words),
      h('div', { className: 'zia-keyword-answer' }, h('b', { textContent: 'ZIA' }), kind, answer, mood, affection),
      h('div', { className: 'zia-keyword-send' }, h('small', { textContent: 'puis envoie' }), send),
      h('span', { className: 'zia-step-tools' }, button('↑', () => move(-1), 'Avant (le premier qui convient répond)'), button('↓', () => move(1), 'Après'),
        button('✕', () => save({ ...current, entries: current.entries.filter((_, at) => at !== index) }, 'Mot-clé retiré.'), 'Retirer')));
    card.dataset.ziaKeyword = entry.id;
    return card;
  });
  const add = button('+ Mot-clé', () => {
    if (full) return;
    const id = uniqueId('mot', current.entries.map(entry => entry.id));
    save({ ...current, entries: [...current.entries, { id, words: ['bonjour'], text: 'Bonjour à toi.' }] }, 'Mot-clé ajouté : écrivez les mots du joueur et la réponse de ZIA.');
  }, 'Des mots du joueur et la réponse de ZIA', { ziaAddKeyword: '' });
  add.disabled = full;
  const common = button('+ Mots-clés courants', () => {
    const have = new Set(current.entries.map(entry => entry.id));
    const added = COMMON_KEYWORDS.filter(entry => !have.has(entry.id)).slice(0, ZIA_KEYWORD_LIMITS.entries - current.entries.length);
    if (!added.length) { host.report('Les mots-clés courants sont déjà là.'); return; }
    save({ ...current, entries: [...current.entries, ...added] }, `${added.length} mots-clés courants ajoutés (salut, merci, aide, qui es-tu, insultes, compliments, oui, non).`);
  }, 'Salut, merci, aide, qui es-tu, insultes, compliments, oui, non', { ziaCommonKeywords: '' });
  const fallback = input(current.fallback ?? '', value => {
    const text = value.trim().slice(0, 200);
    const rest = { entries: current.entries };
    save(text ? { ...rest, fallback: text } : rest, 'Réponse par défaut changée.');
  }, 'text', 'Quand rien ne correspond', 'kw.fallback');
  fallback.placeholder = ZIA_FALLBACK;
  fallback.dataset.ziaKeywordFallback = '';
  const list = h('ol', { className: 'zia-keywords' }, ...rows);
  list.dataset.ziaKeywords = '';
  panel.append(h('div', { className: 'zia-thread-head' }, h('h3', { textContent: 'Mots-clés' }),
    h('p', { className: 'term-hint', textContent: 'Quand le réseau est bon, le joueur peut écrire à ZIA sur le téléphone. Elle répond au premier mot-clé que son texte contient (accents et majuscules ignorés) ; une réponse peut aussi envoyer un message à la logique.' })),
  list, current.entries.length ? '' : h('p', { className: 'term-hint', textContent: 'Aucun mot-clé : le téléphone ne propose pas d’écrire.' }),
  h('div', { className: 'zia-add-bar' }, add, common), field('Quand rien ne correspond, ZIA dit', fallback));

  // Right: try a sentence as the player.
  const trial = h('input', { type: 'text', maxLength: ZIA_KEYWORD_LIMITS.typed, placeholder: 'Le joueur écrit…' });
  trial.setAttribute('aria-label', 'Essayer une phrase');
  trial.dataset.ziaKeywordTry = '';
  const result = h('p', { className: 'zia-keyword-result' });
  result.dataset.ziaKeywordResult = '';
  const show = () => {
    if (!trial.value.trim()) { result.textContent = ''; return; }
    const entry = matchKeyword(current.entries, trial.value);
    result.textContent = entry
      ? `→ « ${entry.words[0]} » : ZIA ${entry.text !== undefined ? `dit « ${entry.text} »` : `dit une réplique « ${ZIA_INTENTS[entry.say as keyof typeof ZIA_INTENTS] ?? entry.say} »`}${entry.send ? `, puis envoie « ${entry.send} »` : ''}.`
      : `→ aucun mot-clé : ZIA dit « ${current.fallback ?? ZIA_FALLBACK} ».`;
  };
  trial.oninput = show;
  settings.append(h('h3', { textContent: 'Essayer' }), trial, result);
}
