import type { Room } from '../../content/room';
import type { Term, TermReader } from '../../content/reactions';
import { ZIA_AFFECTION_START, ZIA_INTENTS, ZIA_MOODS, clampAffection, ziaIntents, ziaMoods, type ZiaMood } from '../../content/zia';
import {
  answerTyped, COMMON_KEYWORDS, KEYWORD_MATCHES, KEYWORD_VARY, remember, wordFamilies, ZIA_KEYWORD_LIMITS, ZIA_WORD_FAMILIES,
  type KeywordMatch, type KeywordMemory, type ZiaKeyword, type ZiaKeywords, type ZiaWordFamily,
} from '../../content/zia-keywords';
import { uniqueId } from '../../content/terminal-nodes';
import { button, choice, field, h, input, lines } from './dom';
import { renderKeywordMap } from './keyword-map';
import { AFFECTION_CHOICES, omit, type ExchangesHost } from './exchanges';

/**
 * « Mots-clés » of the atelier ZIA (ZA-3, ZA-6): how she answers what the player writes on the
 * phone, as a small pseudo-AI. Centre, the entries (words, families, a sequence or a code; an
 * optional condition; several answers, at random or in turn) and the families of words; right, a
 * conversation to try them as the player would, her affection and counters kept between lines.
 */

/** The simple conditions offered on an entry (any other one, written in Orchestrer, is shown as is). */
type ConditionKind = '' | 'aff-min' | 'aff-max' | 'mood' | 'self' | 'family' | 'other';
function conditionKind(term: Term | undefined, entry: ZiaKeyword): ConditionKind {
  if (!term) return '';
  if ('ziaAffection' in term) return term.ziaAffection === 'at-most' ? 'aff-max' : 'aff-min';
  if ('ziaMood' in term && term.is) return 'mood';
  if ('ziaHeard' in term && term.compare === 'at-least') return term.ziaHeard === entry.id ? 'self' : term.ziaHeard.startsWith('#') ? 'family' : 'other';
  return 'other';
}

/** The trial conversation of the right column, kept while the atelier redraws. */
let trial: { room?: string; memory: KeywordMemory; affection: number; mood: ZiaMood; log: { who: 'joueur' | 'zia' | 'note'; text: string }[] } = { memory: { heard: {}, seq: 0 }, affection: ZIA_AFFECTION_START, mood: 'neutral', log: [] };

export function renderKeywords(host: ExchangesHost, panel: HTMLElement, settings: HTMLElement) {
  const room = host.room();
  if (!room) return;
  const current: ZiaKeywords = room.ziaKeywords ?? { entries: [] };
  const families = wordFamilies(current);
  const save = (next: ZiaKeywords, done?: string) => {
    const now = host.room();
    if (!now) return;
    const clean: ZiaKeywords = next.families?.length ? next : omit(next, 'families');
    const candidate = { ...now, ziaKeywords: clean } as Room;
    if (!clean.entries.length && clean.fallback === undefined && !clean.families) delete (candidate as { ziaKeywords?: unknown }).ziaKeywords;
    if (host.commit(candidate) && done) host.report(done);
  };
  const setEntry = (index: number, entry: ZiaKeyword, done?: string) => save({ ...current, entries: current.entries.map((item, at) => (at === index ? entry : item)) }, done);
  const full = current.entries.length >= ZIA_KEYWORD_LIMITS.entries;
  const familyLabel = (id: string) => families.find(family => family.id === id)?.label ?? id;

  const rows = current.entries.map((entry, index) => {
    const key = `kw.${entry.id}`;
    // « Le joueur écrit » : how, which words, which families.
    const match = choice(Object.entries(KEYWORD_MATCHES), entry.match ?? 'any', value => {
      const rest = omit(entry, 'match');
      setEntry(index, value === 'any' ? rest : { ...rest, match: value as KeywordMatch });
    }, 'Comment chercher', `${key}.match`);
    match.dataset.ziaKeywordMatch = entry.id;
    const words = input(entry.words.join(', '), value => {
      const list = value.split(',').map(word => word.trim().slice(0, ZIA_KEYWORD_LIMITS.word)).filter(Boolean).slice(0, ZIA_KEYWORD_LIMITS.words);
      if (list.length || entry.families?.length || entry.match === 'anything') setEntry(index, { ...entry, words: list });
      else host.report('Il faut au moins un mot ou une famille de mots.');
    }, 'text', 'Mots du joueur (séparés par des virgules)', `${key}.words`);
    words.placeholder = entry.match === 'code' ? 'le code exact' : entry.families?.length ? 'mots en plus (facultatif)' : 'mots, séparés par des virgules';
    words.dataset.ziaKeywordWords = entry.id;
    const familyBox = h('details', { className: 'zia-families-pick' },
      h('summary', { textContent: entry.families?.length ? `familles : ${entry.families.map(familyLabel).join(', ')}` : '+ famille de mots' }),
      h('div', { className: 'zia-families-grid' }, ...families.map(family => {
        const on = entry.families?.includes(family.id) ?? false;
        const box = h('input', { type: 'checkbox', checked: on });
        box.onchange = () => {
          const list = box.checked ? [...(entry.families ?? []), family.id].slice(0, ZIA_KEYWORD_LIMITS.entryFamilies) : (entry.families ?? []).filter(id => id !== family.id);
          const rest = omit(entry, 'families');
          if (!list.length && !entry.words.length) { host.report('Il faut au moins un mot ou une famille de mots.'); return; }
          setEntry(index, list.length ? { ...rest, families: list } : rest);
        };
        box.dataset.ziaKeywordFamily = family.id;
        return h('label', {}, box, ` ${family.label}`);
      })));
    familyBox.dataset.ziaKeywordFamilies = entry.id;
    if (entry.match === 'code' || entry.match === 'anything') familyBox.hidden = true;
    if (entry.match === 'anything') words.hidden = true;

    // « Seulement si » : her affection, her mood, how often she heard it.
    const kind = conditionKind(entry.if, entry);
    const condValue = entry.if && 'value' in entry.if ? entry.if.value : 0;
    const setIf = (term: Term | undefined) => { const rest = omit(entry, 'if'); setEntry(index, term ? { ...rest, if: term } : rest); };
    const makeIf = (value: string, amount: number): Term | undefined => {
      if (value === 'aff-min') return { ziaAffection: 'at-least', value: Math.max(0, Math.min(100, amount || 70)) };
      if (value === 'aff-max') return { ziaAffection: 'at-most', value: Math.max(0, Math.min(100, amount || 30)) };
      if (value === 'mood') return { ziaMood: 'angry', is: true };
      if (value === 'self') return { ziaHeard: entry.id, compare: 'at-least', value: Math.max(1, Math.min(999, amount || 2)) };
      if (value === 'family') return { ziaHeard: `#${entry.families?.[0] ?? 'insulte'}`, compare: 'at-least', value: Math.max(1, Math.min(999, amount || 3)) };
      return undefined;
    };
    const conditions: [string, string][] = [['', 'toujours'], ['aff-min', 'si son affection est au moins'], ['aff-max', 'si son affection est au plus'], ['mood', 'si son humeur est'],
      ['self', 'si elle a déjà répondu à ceci au moins'], ['family', 'si elle a entendu une famille au moins'], ...(kind === 'other' ? [['other', 'condition écrite dans Orchestrer'] as [string, string]] : [])];
    // ZA-7: a follow-up, only right after another keyword answered (« oui » to her question).
    const after = choice([['', 'à tout moment'], ...current.entries.filter(item => item.id !== entry.id).map(item => [item.id, `juste après « ${item.id} »`] as [string, string])], entry.after ?? '', value => {
      const rest = omit(entry, 'after');
      setEntry(index, value ? { ...rest, after: value } : rest);
    }, 'Quand dans la conversation', `${key}.after`);
    after.dataset.ziaKeywordAfter = entry.id;
    const cond = choice(conditions, kind, value => { if (value !== 'other') setIf(makeIf(value, 0)); }, 'Seulement si', `${key}.if`);
    cond.dataset.ziaKeywordIf = entry.id;
    const condExtra: HTMLElement[] = [];
    if (kind === 'aff-min' || kind === 'aff-max' || kind === 'self' || kind === 'family') {
      if (kind === 'family' && entry.if && 'ziaHeard' in entry.if) {
        const term = entry.if;
        condExtra.push(choice(families.map(family => [`#${family.id}`, family.label] as const), term.ziaHeard, value => setIf({ ...term, ziaHeard: value }), 'Famille', `${key}.if.family`));
      }
      const amount = input(condValue, value => setIf(makeIf(kind, Math.round(Number(value)))), 'number', kind.startsWith('aff') ? 'Affection (0 à 100)' : 'Nombre de fois', `${key}.if.value`);
      amount.className = 'zia-num';
      amount.dataset.ziaKeywordIfValue = entry.id;
      condExtra.push(amount, h('small', { textContent: kind.startsWith('aff') ? '/ 100' : 'fois' }));
    }
    if (kind === 'mood' && entry.if && 'ziaMood' in entry.if) {
      condExtra.push(choice(ziaMoods.map(mood => [mood, ZIA_MOODS[mood].label] as const), entry.if.ziaMood, value => setIf({ ziaMood: value as ZiaMood, is: true }), 'Humeur', `${key}.if.mood`));
    }

    // « ZIA répond » : her lines (one per line), or a line of one of her meanings.
    const written = entry.say === undefined || entry.text !== undefined || entry.replies !== undefined;
    const answerKind = choice([['text', 'écrit'], ['say', 'réplique type']], written ? 'text' : 'say', value => {
      const rest = omit(entry, 'text', 'say', 'replies', 'vary');
      setEntry(index, value === 'text' ? { ...rest, text: 'D’accord.' } : { ...rest, say: 'chat' });
    }, 'Réponse de ZIA', `${key}.kind`);
    const all = [...(entry.text !== undefined ? [entry.text] : []), ...(entry.replies ?? [])];
    let answer: HTMLElement;
    if (written) {
      const box = h('textarea', { value: all.join('\n'), rows: Math.min(6, Math.max(2, all.length + 1)), placeholder: 'Une réponse par ligne : elle en choisit une. {fois}, {joueur}, {affection} changent.' });
      box.setAttribute('aria-label', 'Ce que répond ZIA (une réponse par ligne)');
      box.dataset.termKey = `${key}.text`;
      box.onchange = () => {
        const list = lines(box.value).map(line => line.slice(0, 200)).slice(0, ZIA_KEYWORD_LIMITS.replies + 1);
        if (!list.length) { host.report('Écrivez au moins une réponse.'); return; }
        const rest = omit(entry, 'text', 'replies', 'say');
        setEntry(index, { ...rest, text: list[0]!, ...(list.length > 1 ? { replies: list.slice(1) } : {}) });
      };
      answer = box;
    } else {
      answer = choice([...ziaIntents.map(intent => [intent, ZIA_INTENTS[intent]] as const), ...(room.ziaReplies ?? []).map(reply => [reply.id, reply.label] as const)], entry.say,
        value => setEntry(index, { ...entry, say: value }), 'Réplique type', `${key}.say`);
    }
    answer.dataset.ziaKeywordAnswer = entry.id;
    const vary = choice(Object.entries(KEYWORD_VARY), entry.vary ?? 'random', value => {
      const rest = omit(entry, 'vary');
      setEntry(index, value === 'order' ? { ...rest, vary: 'order' } : rest);
    }, 'Quelle réponse', `${key}.vary`);
    vary.dataset.ziaKeywordVary = entry.id;
    vary.hidden = all.length < 2;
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
    const copy = () => {
      if (full) return;
      const id = uniqueId(entry.id.slice(0, 34), current.entries.map(item => item.id));
      const list = [...current.entries];
      list.splice(index, 0, { ...entry, id, if: entry.if ?? { ziaAffection: 'at-least', value: 70 } });
      save({ ...current, entries: list }, 'Variante ajoutée au-dessus : elle répond quand sa condition tient, sinon l’originale.');
    };
    const card = h('li', { className: 'zia-keyword' },
      h('div', { className: 'zia-keyword-words' }, h('b', { textContent: 'Le joueur écrit' }), match, words, familyBox),
      h('div', { className: 'zia-keyword-if' }, after, h('small', { textContent: 'seulement' }), cond, ...condExtra),
      h('div', { className: 'zia-keyword-answer' }, h('b', { textContent: 'ZIA' }), answerKind, answer, vary, mood, affection),
      h('div', { className: 'zia-keyword-send' }, h('small', { textContent: 'puis envoie' }), send, h('small', { className: 'zia-keyword-id', textContent: `nom : ${entry.id}` })),
      h('span', { className: 'zia-step-tools' }, button('↑', () => move(-1), 'Avant (à précision égale, le premier répond)'), button('↓', () => move(1), 'Après'),
        button('⧉', copy, 'Variante sous condition (affection, humeur, répétition)', { ziaKeywordCopy: entry.id }),
        button('✕', () => save({ ...current, entries: current.entries.filter((_, at) => at !== index) }, 'Mot-clé retiré.'), 'Retirer')));
    card.dataset.ziaKeyword = entry.id;
    return card;
  });

  const addEntry = (entry: Omit<ZiaKeyword, 'id'>, base: string, done: string) => {
    if (full) return;
    const id = uniqueId(base, current.entries.map(item => item.id));
    save({ ...current, entries: [...current.entries, { id, ...entry } as ZiaKeyword] }, done);
  };
  const add = button('+ Mots', () => addEntry({ words: ['bonjour'], text: 'Bonjour à toi.' }, 'mot', 'Mot-clé ajouté : écrivez les mots du joueur et la réponse de ZIA.'),
    'Des mots du joueur et la réponse de ZIA', { ziaAddKeyword: '' });
  const addFamily = button('+ Famille', () => addEntry({ words: [], families: ['insulte'], vary: 'order', text: 'Pardon ?', replies: ['Encore une et je boude.'], mood: 'angry', affection: -10 }, 'famille',
    'Réaction à une famille de mots ajoutée (insultes) : changez la famille dans « + famille de mots ».'), 'Une réaction à toute une famille de mots (insultes, excuses…)', { ziaAddFamilyKeyword: '' });
  const addCode = button('+ Code', () => addEntry({ words: ['1234'], match: 'code', text: 'Code accepté.', send: 'code-accepte' }, 'code', 'Code ajouté : le joueur doit écrire exactement ce code.'),
    'Un code exact qui envoie un message à la logique', { ziaAddCode: '' });
  const addSequence = button('+ Suite de mots', () => addEntry({ words: ['ouvre', 'porte'], match: 'order', text: 'Je n’ai pas les droits sur cette porte.' }, 'suite', 'Suite de mots ajoutée : les mots doivent venir dans cet ordre.'),
    'Des mots dans un ordre donné (« ouvre … porte »)', { ziaAddSequence: '' });
  for (const item of [add, addFamily, addCode, addSequence]) item.disabled = full;
  const common = button('+ Personnalité de base', () => {
    const have = new Set(current.entries.map(entry => entry.id));
    const added = COMMON_KEYWORDS.filter(entry => !have.has(entry.id)).slice(0, ZIA_KEYWORD_LIMITS.entries - current.entries.length);
    if (!added.length) { host.report('La personnalité de base est déjà là.'); return; }
    save({ ...current, entries: [...current.entries, ...added] }, `${added.length} réactions ajoutées : insultes qui montent jusqu’à bouder, excuses, compliments, tendresse selon l’affection, menaces, rires, peur, aide, oui, non…`);
  }, 'Une ZIA cohérente en un clic : salut, merci, excuses, insultes en escalade, compliments, menaces…', { ziaCommonKeywords: '' });
  const fallback = input(current.fallback ?? '', value => {
    const text = value.trim().slice(0, 200);
    save(text ? { ...current, fallback: text } : omit(current, 'fallback'), 'Réponse par défaut changée.');
  }, 'text', 'Quand rien ne correspond', 'kw.fallback');
  fallback.placeholder = 'Je n’ai pas compris… (trois phrases au hasard)';
  fallback.dataset.ziaKeywordFallback = '';
  const list = h('ol', { className: 'zia-keywords' }, ...rows);
  list.dataset.ziaKeywords = '';
  panel.append(h('div', { className: 'zia-thread-head' }, h('h3', { textContent: 'Quand le joueur écrit : ce que ZIA répond' }),
    h('p', { className: 'term-hint', textContent: 'Quand le réseau est bon, le joueur écrit à ZIA sur le téléphone. Le mot-clé le plus précis répond : une suite de la réponse d’avant (« juste après »), un code exact, puis tous les mots ou une suite de mots, puis un seul mot ou une famille. À précision égale, le premier de la liste. Accents, majuscules et pluriels sont ignorés ; « mot* » veut dire « commence par » ; {fois}, {joueur} et {affection} changent dans ses réponses. ⧉ crée une variante sous condition (affection, humeur, répétition).' })),
  h('div', { className: 'zia-add-bar' }, common, add, addFamily, addSequence, addCode),
  // Lot ZIA-NOEUDS-6: the same keywords in nodes; a click shows the card that sets it.
  renderKeywordMap(current, families, id => {
    const target = id ? list.querySelector<HTMLElement>(`[data-zia-keyword="${CSS.escape(id)}"]`) : fallback;
    if (!target) return;
    list.querySelectorAll('.is-picked').forEach(item => item.classList.remove('is-picked'));
    target.classList.add('is-picked');
    target.scrollIntoView({ block: 'nearest' });
    (id ? target.querySelector<HTMLElement>('[data-zia-keyword-words], select') : target)?.focus({ preventScroll: true });
  }),
  list, current.entries.length ? '' : h('p', { className: 'term-hint', textContent: 'Aucun mot-clé : le téléphone ne propose pas d’écrire.' }),
  field('Quand rien ne correspond, ZIA dit', fallback),
  renderFamilies(current, save));

  renderTrial(room, current, settings);
}

/** The families: the built-in ones (extendable) and the level's own. */
function renderFamilies(current: ZiaKeywords, save: (next: ZiaKeywords, done?: string) => void) {
  const own = current.families ?? [];
  const setOwn = (next: ZiaWordFamily[], done?: string) => save({ ...current, families: next }, done);
  const rows = wordFamilies(current).map(family => {
    const builtIn = ZIA_WORD_FAMILIES.find(item => item.id === family.id);
    const mine = own.find(item => item.id === family.id);
    const extra = mine?.words ?? [];
    const words = h('textarea', { rows: 2, value: (builtIn ? extra : family.words).join(', '), placeholder: builtIn ? 'mots en plus pour ce niveau' : 'mots de la famille' });
    words.setAttribute('aria-label', `Mots de la famille ${family.label}`);
    words.dataset.termKey = `kw.family.${family.id}`;
    words.dataset.ziaFamilyWords = family.id;
    words.onchange = () => {
      const list = words.value.split(/[,\n]/).map(item => item.trim().slice(0, ZIA_KEYWORD_LIMITS.word)).filter(Boolean).slice(0, ZIA_KEYWORD_LIMITS.familyWords);
      const others = own.filter(item => item.id !== family.id);
      if (!list.length) setOwn(others, builtIn ? 'Mots en plus retirés.' : 'Famille retirée.');
      else setOwn([...others, { id: family.id, label: mine?.label ?? family.label, words: list }], 'Famille mise à jour.');
    };
    const row = h('details', { className: 'zia-family' },
      h('summary', {}, h('b', { textContent: family.label }), h('small', { textContent: ` ${family.words.length} mots${builtIn ? '' : ' · du niveau'}` })),
      builtIn ? h('p', { className: 'term-hint', textContent: builtIn.words.join(', ') }) : '',
      words);
    row.dataset.ziaFamily = family.id;
    return row;
  });
  const add = button('+ Famille de mots du niveau', () => {
    if (own.length >= ZIA_KEYWORD_LIMITS.families) return;
    const ids = wordFamilies(current).map(family => family.id);
    const id = uniqueId('famille', ids);
    setOwn([...own, { id, label: `Famille ${own.length + 1}`, words: ['mot'] }], 'Famille ajoutée : écrivez ses mots, puis cochez-la dans un mot-clé.');
  }, 'Vos propres familles de mots (lieux, objets, personnages du niveau…)', { ziaAddFamily: '' });
  add.disabled = own.length >= ZIA_KEYWORD_LIMITS.families;
  return h('section', { className: 'zia-families' }, h('h4', { textContent: 'Familles de mots' }),
    h('p', { className: 'term-hint', textContent: 'Un mot-clé peut écouter toute une famille : il répond dès qu’un de ses mots est écrit. Les familles fournies se complètent ici pour le niveau.' }),
    ...rows, add);
}

/** Right column: a conversation as the player, her affection, mood and counters kept between lines. */
function renderTrial(room: Room, current: ZiaKeywords, settings: HTMLElement) {
  const roomId = room.id;
  if (trial.room !== roomId) trial = { room: roomId, memory: { heard: {}, seq: 0 }, affection: ZIA_AFFECTION_START, mood: 'neutral', log: [] };
  const log = h('ol', { className: 'zia-trial-log' });
  log.dataset.ziaKeywordLog = '';
  const state = h('p', { className: 'zia-trial-state' });
  const result = h('p', { className: 'zia-keyword-result' });
  result.dataset.ziaKeywordResult = '';
  const draw = () => {
    log.replaceChildren(...trial.log.slice(-30).map(item => h('li', { className: `zia-trial-${item.who}`, textContent: item.text })));
    requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; });
    state.textContent = `Affection ${trial.affection} · ${ZIA_MOODS[trial.mood].label}`;
  };
  const reader: TermReader = {
    signal: () => undefined, memory: () => undefined, declared: () => undefined, clip: () => undefined,
    ziaMood: () => trial.mood, ziaAffection: () => trial.affection,
  };
  const describe = (typed: string) => {
    const answer = answerTyped(current, typed, trial.memory, reader);
    const said = answer.text ?? `(réplique « ${ZIA_INTENTS[answer.say as keyof typeof ZIA_INTENTS] ?? answer.say} »)`;
    const why = answer.entry ? `mot-clé « ${answer.entry.id} »${answer.entry.after ? ` (suite de « ${answer.entry.after} »)` : ''}` : 'aucun mot-clé';
    return { answer, said, why };
  };
  const box = h('input', { type: 'text', maxLength: ZIA_KEYWORD_LIMITS.typed, placeholder: 'Le joueur écrit… (Entrée)' });
  box.setAttribute('aria-label', 'Essayer une phrase');
  box.dataset.ziaKeywordTry = '';
  box.oninput = () => {
    if (!box.value.trim()) { result.textContent = ''; return; }
    const { answer, said, why } = describe(box.value);
    result.textContent = `→ ${why} : ZIA dirait « ${said} »${answer.send ? `, puis enverrait « ${answer.send} »` : ''}.`;
  };
  const send = () => {
    const typed = box.value.trim();
    if (!typed) return;
    const { answer, said, why } = describe(typed);
    trial.memory = remember(trial.memory, answer);
    if (answer.affection) trial.affection = clampAffection(trial.affection + answer.affection);
    if (answer.mood) trial.mood = answer.mood;
    trial.log.push({ who: 'joueur', text: typed }, { who: 'zia', text: said },
      { who: 'note', text: `${why}${answer.affection ? `, affection ${answer.affection > 0 ? '+' : ''}${answer.affection}` : ''}${answer.send ? `, envoie « ${answer.send} »` : ''}` });
    box.value = '';
    result.textContent = '';
    draw();
  };
  box.onkeydown = event => { if (event.key === 'Enter') { event.preventDefault(); send(); } };
  const restart = button('Recommencer', () => { trial = { room: roomId, memory: { heard: {}, seq: 0 }, affection: ZIA_AFFECTION_START, mood: 'neutral', log: [] }; draw(); },
    'Oublier la conversation d’essai', { ziaKeywordRestart: '' });
  draw();
  settings.append(h('h3', { textContent: 'Essayer la conversation' }),
    h('p', { className: 'term-hint', textContent: 'Écrivez comme le joueur : elle garde son affection, son humeur et ce qu’elle a entendu, comme en jeu.' }),
    log, box, result, h('div', { className: 'zia-trial-tools' }, state, restart));
}
