import { aiCast, aiCastIds, type AiCastId } from '../../content/ai-cast';
import { addAnswer, comesBack, dropAnswer, dialogueStarters, nodeOuts, sendOut, varyOut, type NodeOut } from '../../content/dialogue-edit';
import { answerActions, launchCues, wiredTargets, withAnswerAction, withLaunch } from '../../content/dialogue-object';
import { DIALOGUE_LIMITS, DIALOGUE_MATCHES, DIALOGUE_VARY, exitTargets, type Dialogue, type DialogueNode } from '../../content/dialogues';
import type { Condition, Term } from '../../content/reactions';
import { triggerText } from '../../content/reaction-words';
import type { Room } from '../../content/room';
import { ZIA_MOODS, type ZiaMood } from '../../content/zia';
import { KEYWORD_MATCHES, listens } from '../../content/zia-keywords';
import { mendOf } from './talk-panel';
import { heardOut, normalizeWords, wordFamilies } from '../../content/zia-answers';
import { conditionEditor } from './dialogue-condition';
import { loopLimit, loopModes, nodeText, clip } from './dialogue-node-view';
import type { DialogueEditorHost } from './dialogue-editor';
import { calledNode, LOOKS, lookOf } from './dialogue-shapes';
import { area, button, choice, field, h, input, spokenField, type Pair } from './dom';

/**
 * ZN-1 (docs/166): the settings of the logic nodes of a dialogue in the inspector — words heard,
 * cases, loops — and the outputs of any node: where each leads (one node or several possible
 * answers), what it sends and does in the level.
 */
type Of<K extends DialogueNode['kind']> = Extract<DialogueNode, { kind: K }>;
type Set = (next: DialogueNode, words?: string) => void;

/** The name of a message of the level's logic, from what the author types. */
export const message = (text: string) => normalizeWords(text).replace(/\*/g, '').replace(/ +/g, '-').replace(/^[^a-z]+|-+$/g, '').slice(0, 62);

const changed = <T,>(items: readonly T[], at: number, item: T) => items.map((other, index) => (index === at ? item : other));
const swapped = <T,>(items: readonly T[], at: number) => { const copy = [...items]; [copy[at - 1], copy[at]] = [copy[at]!, copy[at - 1]!]; return copy; };

/** « Mots reconnus »: her question if any, the groups of words, a sentence to try. */
export function typedFields(room: Room, node: Of<'typed'>, set: Set, who: AiCastId, commit: (next: Room) => boolean): Node[] {
  const families = wordFamilies(room.ziaKeywords);
  const rows = h('ol', { className: 'dlg-outs dlg-cards' });
  node.outs.forEach((item, at) => {
    const put = (next: typeof item) => set({ ...node, outs: changed(node.outs, at, next) });
    const chosen = item.families ?? [];
    const add = choice([['', '＋ famille de mots…'], ...families.filter(family => !chosen.includes(family.id)).map(family => [family.id, `${family.label} (${family.words.slice(0, 3).join(', ')}…)`] as const)], '',
      value => value && put({ ...item, families: [...chosen, value] }), `Ajouter une famille de mots à la sortie ${at + 1}`, `dlg-family-${at}`);
    add.disabled = chosen.length >= 4;
    const chips = h('span', { className: 'dlg-chips' }, ...chosen.map(id => button(`#${families.find(family => family.id === id)?.label ?? id} ✕`, () => {
      const rest = { ...item, families: chosen.filter(other => other !== id) };
      if (!rest.families.length) { const { families: gone, ...bare } = rest; void gone; put(bare); } else put(rest);
    }, 'Retirer cette famille de mots')), add);
    rows.append(h('li', {},
      h('span', { className: 'dlg-card-head' },
        input(item.label, value => value.trim() && put({ ...item, label: value.trim().slice(0, 40) }), 'text', `Sortie ${at + 1}`, `dlg-out-${at}`),
        at ? button('↑', () => set({ ...node, outs: swapped(node.outs, at) }), 'Lire ce groupe avant le précédent') : '',
        button('✕', () => set({ ...node, outs: node.outs.filter((_, index) => index !== at) }), 'Retirer cette sortie')),
      input(item.words.join(', '), value => put({ ...item, words: [...new Set(value.split(',').map(word => normalizeWords(word).slice(0, DIALOGUE_LIMITS.word).trim()).filter(Boolean))].slice(0, DIALOGUE_LIMITS.words) }), 'text', `Mots de la sortie ${at + 1}`, `dlg-words-${at}`),
      chips,
      choice(DIALOGUE_MATCHES.map(id => [id, KEYWORD_MATCHES[id]] as const), item.match ?? 'any', value => {
        const { match, ...bare } = item;
        void match;
        put(value === 'any' ? bare : { ...bare, match: value as (typeof DIALOGUE_MATCHES)[number] });
      }, `Comment chercher les mots de la sortie ${at + 1}`, `dlg-match-${at}`)));
  });
  const verdict = h('output', { className: 'term-hint' });
  verdict.dataset.dlgTryOut = '';
  const phrase = h('input', { type: 'text', placeholder: 'Essayer une phrase du joueur…' });
  phrase.setAttribute('aria-label', 'Essayer une phrase du joueur');
  phrase.dataset.dlgTry = '';
  phrase.oninput = () => {
    const at = heardOut(node, phrase.value, families, mendOf(room.ziaKeywords));
    verdict.textContent = phrase.value.trim() ? `lu « ${normalizeWords(phrase.value)} » → ${node.outs[at]?.label ?? 'autre chose'}` : '';
  };
  // docs/192: off the subject, she answers from her base of conversation and keeps waiting for these words.
  const chat = h('input', { type: 'checkbox', checked: node.chat === true });
  chat.dataset.dlgChat = '';
  chat.onchange = () => {
    const { chat: was, other, ...bare } = node;
    void was;
    set(chat.checked ? { ...bare, chat: true } : { ...bare, ...(other ? { other } : {}) }, chat.checked ? 'Hors sujet, elle répond avec ses mots et attend toujours la bonne réponse.' : '« autre chose » est de nouveau une sortie.');
  };
  const mute = node.chat && !listens(room.ziaKeywords, who);
  return [
    ...spokenField('Question', area(node.text ?? '', value => {
      const { text, ...bare } = node;
      void text;
      set(value.trim() ? { ...bare, text: value.trim().slice(0, 200) } : bare);
    }, 2, 'Question', 'dlg-text'), room.memories),
    h('p', { className: 'term-hint', textContent: 'Vide : l’IA ne demande rien, elle attend ce que le joueur écrit.' }),
    h('h4', { textContent: 'Mots attendus (séparés par des virgules)' }), rows,
    ...(node.outs.length < DIALOGUE_LIMITS.outs ? [button('+ Groupe de mots', () => set({ ...node, outs: [...node.outs, { label: `mots ${node.outs.length + 1}`, words: [] }] }), 'Une sortie de plus', { dlgAddOut: '' })] : []),
    h('p', { className: 'term-hint', textContent: 'Tout est lu en minuscules, sans accents ni ponctuation ; les pluriels passent, « port* » = commence par « port ». Le premier groupe qui correspond l’emporte, sinon « autre chose ».' }),
    h('label', { className: 'term-hint' }, chat, ` Autre chose : ${aiCast[who].name} répond de sa base de discussion, puis attend encore`),
    ...(mute ? [button(`Allumer la base de discussion de ${aiCast[who].name}`, () => {
      const latest = room.ziaKeywords ?? { entries: [] };
      commit({ ...room, ziaKeywords: { ...latest, talk: { ...latest.talk, [who]: {} } } });
    }, 'Sans elle, elle dit seulement qu’elle n’a pas compris', { dlgChatTalk: who })] : []),
    h('div', { className: 'dlg-try' }, phrase, verdict),
  ];
}

/** REPLIQUES-3 (docs/192): « Relancer » — what she writes while a question has no answer. */
export function nudgeFields(node: Of<'choice'> | Of<'typed'>, set: Set, memories: Room['memories']): Node[] {
  const { nudge, ...bare } = node;
  const on = h('input', { type: 'checkbox', checked: nudge !== undefined });
  on.dataset.dlgNudge = '';
  on.onchange = () => set(on.checked ? { ...node, nudge: { after: 20, times: 2 } } : bare as typeof node, on.checked ? 'Sans réponse après 20 s, elle relance le joueur, deux fois au plus.' : 'Elle attend la réponse sans relancer.');
  const box = h('div', { className: 'dlg-nudge' }, h('label', { className: 'term-hint', title: 'La question attend toujours : elle écrit seulement une notification de plus' }, on, ' Relancer si le joueur ne répond pas'));
  if (!nudge) return [box];
  const put = (next: Partial<typeof nudge>) => set({ ...node, nudge: { ...nudge, ...next } });
  return [box,
    field('Relancer après (s)', input(nudge.after, value => { const after = Number(value); if (after >= 5 && after <= DIALOGUE_LIMITS.wait) put({ after }); }, 'number', 'Secondes avant de relancer', 'dlg-nudge-after')),
    field('Fois au plus', input(nudge.times, value => { const times = Math.round(Number(value)); if (times >= 1 && times <= DIALOGUE_LIMITS.nudges) put({ times }); }, 'number', 'Nombre de relances', 'dlg-nudge-times')),
    ...spokenField('Ce qu’elle écrit', area(nudge.text ?? '', value => {
      const { text, ...rest } = nudge;
      void text;
      set({ ...node, nudge: value.trim() ? { ...rest, text: value.trim().slice(0, 200) } : rest });
    }, 2, 'Texte de la relance', 'dlg-nudge-text'), memories),
    h('p', { className: 'term-hint', textContent: 'Vide : sa réplique type « relancer le joueur », dans sa voix. Sans réseau, elle attend.' })];
}

const always = (term: Term): Condition => ({ mode: 'all', terms: [term] });
/** The cases of one thing read: each mood of an AI, the steps of her affection, the values of a memory. */
function casesOf(room: Room, subject: string): Of<'cases'>['cases'] {
  const [what, id = ''] = subject.split(':');
  const who = id && id !== 'zia' && what !== 'memory' ? { who: id as AiCastId } : {};
  if (what === 'mood') return (['happy', 'sulky', 'angry', 'concerned'] as ZiaMood[]).map(mood => ({ label: ZIA_MOODS[mood].label, if: always({ ziaMood: mood, is: true, ...who }) }));
  if (what === 'affection') return ([[70, 'l’aime bien'], [40, 'neutre']] as const).map(([value, label]) => ({ label, if: always({ ziaAffection: 'at-least', value, ...who }) }));
  const memory = room.memories?.find(item => item.id === id);
  if (memory?.kind === 'steps') return memory.values.slice(0, DIALOGUE_LIMITS.cases).map(step => ({ label: step, if: always({ memory: id, step }) }));
  if (memory?.kind === 'counter') return [3, 2, 1].map(value => ({ label: `${value} ou plus`, if: always({ memory: id, compare: 'at-least', value }) }));
  return memory ? [{ label: 'oui', if: always({ memory: id, is: true }) }] : [];
}

/** « Cas »: if, else if…, else, read from top to bottom. */
export function casesFields(room: Room, node: Of<'cases'>, set: Set): Node[] {
  const rows = h('ol', { className: 'dlg-outs dlg-cards' });
  node.cases.forEach((item, at) => rows.append(h('li', {},
    h('span', { className: 'dlg-card-head' }, h('b', { textContent: at ? 'Sinon si' : 'Si' }),
      input(item.label ?? '', value => {
        const { label, ...bare } = item;
        void label;
        set({ ...node, cases: changed(node.cases, at, value.trim() ? { ...bare, label: value.trim().slice(0, 40) } : bare) });
      }, 'text', `Nom du cas ${at + 1}`, `dlg-case-${at}`),
      at ? button('↑', () => set({ ...node, cases: swapped(node.cases, at) }), 'Lire ce cas avant le précédent') : '',
      node.cases.length > 1 ? button('✕', () => set({ ...node, cases: node.cases.filter((_, index) => index !== at) }), 'Retirer ce cas') : ''),
    conditionEditor(room, item.if, next => set({ ...node, cases: changed(node.cases, at, { ...item, if: next }) }), `dlg-case-${at}`))));
  const subjects: Pair[] = [['', 'Remplir les cas selon…'], ...aiCastIds.map(id => [`mood:${id}`, `l’humeur de ${aiCast[id].name}`] as const),
    ...aiCastIds.map(id => [`affection:${id}`, `l’affection de ${aiCast[id].name}`] as const), ...(room.memories ?? []).map(item => [`memory:${item.id}`, `la mémoire « ${item.label} »`] as const)];
  return [
    rows,
    ...(node.cases.length < DIALOGUE_LIMITS.cases ? [button('+ Sinon si', () => set({ ...node, cases: [...node.cases, { if: always({ ziaAffection: 'at-least', value: 50 }) }] }), 'Un cas de plus, lu après les autres', { dlgAddCase: '' })] : []),
    choice(subjects, '', value => {
      const cases = casesOf(room, value);
      // The outputs already linked stay, in order.
      if (cases.length) set({ ...node, cases: cases.map((item, at) => { const { label, if: test, ...exit } = node.cases[at] ?? item; void label; void test; return { ...exit, ...item }; }) }, 'Cas remplis : une sortie par valeur, plus « sinon ».');
    }, 'Remplir les cas', 'dlg-cases-fill'),
  ];
}

/** « Si / sinon », and the way to more cases. */
export function ifFields(room: Room, node: Of<'if'>, set: Set): Node[] {
  return [
    conditionEditor(room, node.if, next => set({ ...node, if: next })),
    button('+ Sinon si', () => set({
      kind: 'cases', id: node.id, ...(node.at ? { at: node.at } : {}),
      cases: [{ if: node.if, ...node.then }, { if: always({ ziaAffection: 'at-least', value: 50 }) }], ...(node.else ? { else: node.else } : {}),
    }, 'Le nœud a maintenant plusieurs cas, lus dans l’ordre.'), 'Ajouter un cas : si, sinon si, sinon', { dlgToCases: '' }),
  ];
}

export function loopFields(room: Room, dialogue: Dialogue, node: Of<'loop'>, set: Set): Node[] {
  return [
    field('Répéter', choice(loopModes, node.mode, value => {
      const mode = value as typeof node.mode;
      set({ ...node, mode, ...(mode !== 'times' && !node.if ? { if: always({ ziaAffection: 'at-least', value: 50 }) } : {}) });
    }, 'Répéter', 'dlg-loop-mode')),
    ...(node.mode !== 'times' && node.if ? [conditionEditor(room, node.if, next => set({ ...node, if: next }))] : []),
    field(node.mode === 'times' ? 'Nombre de tours' : 'Au plus (tours)', input(node.times, value => { const times = Math.round(Number(value)); if (times >= 1 && times <= loopLimit) set({ ...node, times }); }, 'number', 'Nombre de tours', 'dlg-loop-times')),
    h('p', { className: 'term-hint', textContent: `${comesBack(dialogue, node.id, 'body') ? '' : '⚠ Aucun tour ne revient ici : reliez la fin du tour à ce nœud. '}« à chaque tour » mène à ce qui se répète, dont la fin revient ici ; « ensuite » continue. Un tour sans attente ni question dure au moins 1 s.` }),
  ];
}

/**
 * LIENS-30 (docs/140): what launches the dialogue, and one more way chosen here: the reaction is
 * written in « Orchestrer », where its line opens. Shown on « Départ » and on the dialogue itself.
 */
export function launchFields(dialogue: Dialogue, host: DialogueEditorHost): Node[] {
  const room = host.room();
  if (!room) return [];
  const starters = dialogueStarters(room, dialogue.id);
  const list = h('ul', {}, ...starters.map(reaction => {
    const when = `Quand ${reaction.when.map(trigger => triggerText(room, trigger)).join(' ou ')}`;
    return h('li', {}, host.openLogic ? button(when, () => host.openLogic!({ at: 'reaction', id: reaction.id }), `Ouvrir « ${reaction.label} » dans « Orchestrer »`, { dlgReaction: reaction.id }) : when);
  }));
  const pick = h('select');
  pick.setAttribute('aria-label', 'Lancer ce dialogue quand…');
  pick.dataset.dlgLaunch = dialogue.id;
  pick.append(new Option(starters.length ? 'Lancer aussi quand…' : 'Lancer quand…', ''), ...launchCues(room).map(({ label, cues }) => {
    const group = h('optgroup');
    group.label = label;
    group.append(...cues.map(cue => new Option(cue.value === 'level-starts' ? cue.label : triggerText(room, cue.make()), cue.value)));
    return group;
  }));
  pick.onchange = () => {
    const current = host.room();
    const made = current && pick.value ? withLaunch(current, dialogue.id, pick.value) : undefined;
    if (made && host.commit(made.room)) host.report(`« ${dialogue.label} » part quand ${triggerText(made.room, made.reaction.when[0]!)} : réaction « ${made.reaction.label} » d’Orchestrer.`);
    else pick.value = '';
  };
  return [
    h('h4', { textContent: 'Lancé par (Orchestrer)' }),
    starters.length ? list : h('p', { className: 'term-hint', textContent: 'Rien ne le lance encore : choisissez ici ce qui le fait partir.' }),
    pick,
  ];
}

/** Where each output leads, how it picks among several answers, what it sends and does in the level. */
export function exitsTable(dialogue: Dialogue, node: DialogueNode, host: DialogueEditorHost, commit: (next: Dialogue, words?: string) => void, open: (id: string) => void): Node[] {
  const outs: NodeOut[] = node.kind === 'end' ? [{ key: 'next', label: 'fin', send: node.send }] : nodeOuts(node);
  if (!outs.length) return [];
  const room = host.room();
  const table = h('ul', { className: 'dlg-sends' });
  table.dataset.dlgSends = '';
  const nameOf = (id: string) => {
    const target = dialogue.nodes.find(item => item.id === id);
    return target && room ? `${LOOKS[lookOf(target)].icon} ${clip(nodeText(room, dialogue, target).far, 26)}` : id;
  };
  for (const out of outs) {
    const item = h('li', {}, h('b', { textContent: out.label }));
    if (node.kind !== 'end') {
      const targets = exitTargets(out);
      const answers = h('span', { className: 'dlg-chips' });
      answers.dataset.dlgAnswers = out.key;
      if (!targets.length) answers.append('→ fin du dialogue ');
      for (const id of targets) answers.append(h('span', { className: 'dlg-chip' },
        button(`→ ${nameOf(id)}`, () => open(id), `Choisir « ${calledNode(dialogue, id)} »`, { dlgAnswer: id }),
        button('✕', () => commit(dropAnswer(dialogue, node.id, out.key, id), `« ${out.label} » ne mène plus à « ${calledNode(dialogue, id)} ».`), `Ne plus mener à « ${calledNode(dialogue, id)} »`, { dlgAnswerDrop: id })));
      if (targets.length <= DIALOGUE_LIMITS.also) answers.append(choice([['', targets.length ? '＋ autre réponse possible…' : 'mener à…'],
        ...dialogue.nodes.filter(other => other.id !== node.id && other.kind !== 'start' && !targets.includes(other.id)).map(other => [other.id, `${nameOf(other.id)} · ${calledNode(dialogue, other.id)}`] as const)], '',
      value => value && commit(addAnswer(dialogue, node.id, out.key, value), `« ${out.label} » peut mener à « ${value} ».`), `Ajouter une suite à « ${out.label} »`, `dlg-answer-${out.key}`));
      if (targets.length > 1) answers.append(choice(Object.entries(DIALOGUE_VARY), out.vary ?? 'random', value => commit(varyOut(dialogue, node.id, out.key, value as 'random' | 'order')), `Comment « ${out.label} » choisit`, `dlg-vary-${out.key}`));
      item.append(answers);
    }
    item.append('envoie ', input(out.send ?? '', value => commit(sendOut(dialogue, node.id, out.key, message(value))), 'text', `Message envoyé par « ${out.label} »`, `dlg-send-${out.key}`));
    // LIENS-9: what this answer does in the level, without typing a message name on both sides.
    const listeners = out.send ? (room?.reactions ?? []).filter(reaction => reaction.when.some(trigger => trigger.on === 'message' && trigger.message === out.send)) : [];
    for (const reaction of listeners) item.append(' ', host.openLogic ? button(reaction.label, () => host.openLogic!({ at: 'reaction', id: reaction.id }), `Ouvrir « ${reaction.label} » dans « Orchestrer »`, { dlgReaction: reaction.id }) : reaction.label);
    const acts = room ? answerActions(room) : [];
    if (acts.length) {
      const act = h('select');
      act.setAttribute('aria-label', `Ce que fait « ${out.label} » dans le niveau`);
      act.dataset.dlgAct = out.key;
      act.append(new Option('Faire…', ''), ...acts.map(({ entity, actions }) => {
        const group = h('optgroup');
        group.label = entity.label;
        group.append(...actions.map(action => new Option(`${action.label} « ${entity.label} »`, action.value)));
        return group;
      }));
      act.onchange = () => {
        const current = host.room();
        const made = current && act.value ? withAnswerAction(current, dialogue.id, node.id, out.key, act.value) : undefined;
        if (made && host.commit(made.room)) host.report(`« ${out.label} » agit maintenant dans le niveau : réaction « ${made.reaction.label} » d’Orchestrer. Annuler retire les deux.`);
      };
      item.append(' ', act);
    }
    table.append(item);
  }
  const wired = room ? wiredTargets(room).map(entity => `« ${entity.label} »`) : [];
  // LIENS-30: why a door of the level is not in « Faire… ».
  const held = h('p', { className: 'term-hint', textContent: `Déjà commandé par un fil, donc absent de « Faire… » : ${wired.slice(0, 4).join(', ')}${wired.length > 4 ? '…' : ''}.` });
  held.dataset.dlgWired = '';
  return [h('h4', { textContent: 'Sorties' }), table, ...(wired.length ? [held] : []), h('p', { className: 'term-hint', textContent: room && !answerActions(room).length
    ? 'Aucun objet libre à commander : posez une porte, une lampe ou une sortie dans « Construire », ou retirez le fil qui commande déjà celle du niveau.'
    : '« Faire… » écrit le message et la réaction d’Orchestrer qui l’entend. Un message écrit à la main est entendu par « Quand le message … est envoyé ».' })];
}
