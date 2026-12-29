import { aiCast, aiCastIds, type AiCastId } from '../../content/ai-cast';
import type { Room } from '../../content/room';
import type { Reaction, Step, Trigger } from '../../content/reactions';
import { conditionText, stepText, triggerText, ziaNetworkChoices } from '../../content/reaction-words';
import { ZIA_DIRECTIONS, ZIA_INTENTS, ZIA_LIMITS, ZIA_MOODS, ziaDirections, ziaIntents, ziaMoods, type ZiaDirection, type ZiaMood } from '../../content/zia';
import { ziaSays } from '../../content/zia-lines';
import {
  addAnswer, addQuestion, exchangeOwner, insertStep, moveStep, newExchange, reactionsOn, removeExchange, removeStep, replaceStep, SIMPLE_TRIGGER_WORDS, withReaction, ziaExchanges,
  type SimpleTrigger, type StepPath,
} from '../../content/zia-exchanges';
import { startText } from '../../content/spoken-values';
import { spokenValues } from '../insert-value';
import { button, check, choice, field, h, input } from './dom';
import { convertible, exchangeToDialogue } from '../../content/dialogue-convert';
import { ZIA_TEMPLATES } from '../../content/zia-templates';
import { PLAY_STATS, statIds, type StatId } from '../../content/play-stats';

/**
 * « Échanges » of the atelier ZIA (lot ZA-1, docs/85, greg 2026-12-13): what ZIA says and when,
 * read as conversations. Left, the list of her exchanges (an answer's follow-up under its question);
 * centre, the chosen one as a thread of bubbles edited in place (her words, her mood, the player's
 * answer buttons, each leading to its follow-up); right, when it starts and how often, then a
 * preview on the phone. An exchange is a reaction of « Orchestrer » (greg's answer 487): one data,
 * seen from both ateliers.
 */
export interface ExchangesHost {
  room(): Room | undefined;
  commit(room: Room): boolean;
  report(text: string): void;
  chosen(): string | undefined;
  choose(id: string | undefined): void;
  /** Lot DG-4: shows a dialogue in « Dialogues » (after a conversion). */
  openDialogue?(id: string): void;
  /** Lot ALL-IA: the AI of the cast chosen above (her exchanges, her words, her affection; absent: ZIA). */
  who?(): AiCastId;
}

/** Lot ALL-IA: the exchanges of the AI chosen above. */
function exchangesOf(host: ExchangesHost, room: Room) {
  const who = host.who?.() ?? 'zia';
  return ziaExchanges(room).filter(item => exchangeOwner(item.reaction) === who);
}

type ZiaStep = Extract<Step, { do: 'zia' }>;
/** A copy of `item` without its optional fields `keys` (absent, not undefined). */
export function omit<T extends object, K extends keyof T>(item: T, ...keys: K[]): Omit<T, K> {
  const copy: Partial<T> = { ...item };
  for (const key of keys) delete copy[key];
  return copy as Omit<T, K>;
}
/** How much a message changes her affection (ZA-4): the steps offered. */
export const AFFECTION_CHOICES = [['-20', '♥ −20'], ['-10', '♥ −10'], ['-5', '♥ −5'], ['0', '♥ inchangée'], ['5', '♥ +5'], ['10', '♥ +10'], ['20', '♥ +20']] as const;
const MOOD_CHOICES = [['', 'humeur inchangée'], ...ziaMoods.map(mood => [mood, ZIA_MOODS[mood].label] as const)] as const;

/** The list of exchanges (left column). */
export function renderExchangeList(host: ExchangesHost, list: HTMLElement) {
  const room = host.room();
  list.replaceChildren();
  if (!room) return;
  const who = host.who?.() ?? 'zia';
  const name = aiCast[who].name;
  const all = exchangesOf(host, room);
  const chosen = host.chosen() ?? all[0]?.reaction.id;
  // Lot DG-4 (greg 2026-12-17): when ZIA speaks is Orchestrer's; a new exchange starts with the level.
  const add = button('+ Échange', () => {
    const current = host.room();
    if (!current) return;
    const made = newExchange(current, `Échange ${all.length + 1}`, defaultTrigger(current, 'level-starts'), 'Bonjour, R-01.', undefined, who);
    if (host.commit(made.room)) { host.choose(made.id); host.report(`Nouvel échange : ${name} dit une phrase au début du niveau. Le moment se change dans Orchestrer.`); }
  }, `Un nouvel échange de ${name} (au début du niveau ; le moment se règle dans Orchestrer)`, { ziaAddExchange: who });
  const items = h('ul', { className: 'zia-exchange-list' });
  items.dataset.ziaExchanges = who;
  items.setAttribute('aria-label', `Échanges de ${name} (flèches haut et bas pour passer de l’un à l’autre)`);
  // ZA-5: ↑ ↓ go from one exchange to the next, the focus follows.
  items.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const rows = [...items.querySelectorAll<HTMLButtonElement>('[data-zia-exchange]')];
    const at = rows.indexOf(document.activeElement as HTMLButtonElement);
    const next = rows[Math.max(0, Math.min(rows.length - 1, at + (event.key === 'ArrowDown' ? 1 : -1)))];
    if (!next) return;
    event.preventDefault();
    event.stopPropagation();
    host.choose(next.dataset.ziaExchange);
    list.querySelector<HTMLElement>(`[data-zia-exchange="${CSS.escape(next.dataset.ziaExchange!)}"]`)?.focus();
  });
  // Each exchange, its follow-ups right under it (indented), in the level's order.
  const children = new Map<string, string[]>();
  for (const item of all) if (item.answerOf) children.set(item.answerOf, [...(children.get(item.answerOf) ?? []), item.reaction.id]);
  const byId = new Map(all.map(item => [item.reaction.id, item.reaction]));
  const shown = new Set<string>();
  const entry = (reaction: Reaction, depth: number) => {
    if (shown.has(reaction.id) || depth > 4) return;
    shown.add(reaction.id);
    const row = button('', () => host.choose(reaction.id), reaction.label, { ziaExchange: reaction.id });
    row.className = 'zia-exchange';
    row.style.setProperty('--depth', String(depth));
    row.append(h('b', { textContent: `${depth ? '↳ ' : ''}${reaction.label}` }), h('small', { textContent: whenWords(room, reaction) }));
    if (reaction.id === chosen) row.setAttribute('aria-current', 'true');
    if (reaction.enabled === false) row.dataset.off = '';
    items.append(h('li', {}, row));
    for (const child of children.get(reaction.id) ?? []) entry(byId.get(child)!, depth + 1);
  };
  for (const item of all) if (!item.answerOf) entry(item.reaction, 0);
  for (const item of all) entry(item.reaction, 0);
  list.append(h('div', { className: 'zia-exchange-add' }, add), items);
  if (!all.length) list.append(h('p', { className: 'term-hint', textContent: `${name} n’a encore aucun échange dans ce niveau. « + Échange » : elle parle au début du niveau (Orchestrer règle le moment), ou créez un dialogue dans « Dialogues ».` }));
}

/** The chosen exchange as a conversation (centre) and its settings with the phone (right). */
export function renderExchange(host: ExchangesHost, panel: HTMLElement, settings: HTMLElement) {
  const room = host.room();
  if (!room) return;
  const owner = host.who?.() ?? 'zia';
  const ownerName = aiCast[owner].name;
  const all = exchangesOf(host, room);
  const id = host.chosen();
  // The exchange chosen stays shown when its first speaker changes (it then lists under her face).
  const reaction = (ziaExchanges(room).find(item => item.reaction.id === id) ?? all[0])?.reaction;
  if (!reaction) {
    panel.append(h('div', { className: 'zia-empty' },
      h('h3', { textContent: `Les échanges de ${ownerName}` }),
      h('p', { textContent: `Un échange, c’est ce que ${ownerName} dit à un moment du niveau : une phrase, une question avec les réponses du joueur, sa réponse à chacune. Créez-en un à gauche.` })));
    return;
  }
  const put = (next: Reaction, done?: string) => {
    const current = host.room();
    if (!current) return false;
    try {
      const ok = host.commit(withReaction(current, next));
      if (ok && done) host.report(done);
      return ok;
    } catch (error) { host.report((error as Error).message); return false; }
  };
  const putRoom = (change: (room: Room) => Room, done: string) => {
    const current = host.room();
    if (!current) return;
    try { if (host.commit(change(current))) host.report(done); } catch (error) { host.report((error as Error).message); }
  };
  const setSteps = (steps: readonly Step[], done?: string) => put({ ...reaction, do: [...steps] }, done);

  // ---- Centre: the thread ----------------------------------------------------------------------
  const thread = h('ol', { className: 'zia-thread' });
  thread.dataset.ziaThread = reaction.id;
  const drawSteps = (steps: readonly Step[], base: StepPath, into: HTMLElement) => {
    steps.forEach((step, index) => {
      const path = [...base, index];
      const tools = h('span', { className: 'zia-step-tools' },
        button('↑', () => setSteps(moveStep(reaction.do, path, -1)), 'Monter'),
        button('↓', () => setSteps(moveStep(reaction.do, path, 1)), 'Descendre'),
        button('✕', () => {
          if (reaction.do.length === 1 && base.length === 0) { host.report('Un échange garde au moins une action : supprimez l’échange à droite.'); return; }
          setSteps(removeStep(reaction.do, path), 'Retiré.');
        }, 'Retirer', { ziaRemoveStep: path.join('.') }));
      const item = h('li', { className: `zia-step zia-step-${step.do}` });
      item.dataset.ziaStep = path.join('.');
      // ZA-5: Alt+↑ / Alt+↓ move the step where the focus is.
      item.addEventListener('keydown', event => {
        if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
        event.preventDefault();
        event.stopPropagation();
        setSteps(moveStep(reaction.do, path, event.key === 'ArrowUp' ? -1 : 1), 'Étape déplacée.');
      });
      if (step.do === 'zia') item.append(bubble(step, path), tools);
      else if (step.do === 'wait') {
        item.append(h('span', { className: 'zia-pause' }, '⏱ pause de ',
          input(step.seconds, value => { const seconds = Number(value.replace(',', '.')); if (seconds > 0) setSteps(replaceStep(reaction.do, path, { ...step, seconds })); }, 'number', 'Secondes de pause', `pause.${path.join('.')}`),
          ' s'), tools);
      } else if (step.do === 'zia-network') {
        const { where, values, setWhere, setValue } = ziaNetworkChoices(room, step);
        item.append(h('span', { className: 'zia-net' }, '📶 réseau de ZIA : ',
          ...(where.length > 1 ? [choice(where, step.room ?? '', id => setSteps(replaceStep(reaction.do, path, setWhere(id))), 'Où le réseau change'), ' '] : []),
          choice(values, String(step.value), value => setSteps(replaceStep(reaction.do, path, setValue(value))), 'Réseau de ZIA')), tools);
      } else if (step.do === 'if') {
        const then = h('ol', { className: 'zia-branch' });
        drawSteps(step.then, [...path, 'then'], then);
        const branches: Node[] = [h('div', { className: 'zia-if' }, h('b', { textContent: 'Si ' }), conditionText(room, step.if)), then];
        if (step.else) {
          const other = h('ol', { className: 'zia-branch' });
          drawSteps(step.else, [...path, 'else'], other);
          branches.push(h('div', { className: 'zia-if' }, h('b', { textContent: 'Sinon' })), other);
        }
        item.append(h('div', { className: 'zia-if-block' }, ...branches), tools);
      } else item.append(h('span', { className: 'zia-other', textContent: stepText(room, step) }), tools);
      into.append(item);
    });
  };
  const bubble = (step: ZiaStep, path: StepPath) => {
    const key = path.join('.');
    const set = (next: ZiaStep, done?: string) => setSteps(replaceStep(reaction.do, path, next), done);
    const words = step.text !== undefined ? 'text' : step.say ? 'say' : 'none';
    const kind = choice([['text', 'écrit'], ['say', 'réplique type'], ['none', 'change d’humeur']], words, value => {
      const rest = omit(step, 'text', 'say', 'direction');
      set(value === 'text' ? { ...rest, text: 'Bonjour, R-01.' } : value === 'say' ? { ...rest, say: 'hello' } : { ...rest, mood: rest.mood ?? 'happy' });
    }, `Ce que ${aiCast[step.who ?? 'zia'].name} fait`, `kind.${key}`);
    const mood = choice(MOOD_CHOICES, step.mood ?? '', value => {
      const rest = omit(step, 'mood');
      set(value ? { ...rest, mood: value as ZiaMood } : rest);
    }, `Humeur de ${aiCast[step.who ?? 'zia'].name}`, `mood.${key}`);
    mood.dataset.ziaMood = key;
    const affection = choice(AFFECTION_CHOICES, String(step.affection ?? 0), value => {
      const rest = omit(step, 'affection');
      set(Number(value) ? { ...rest, affection: Number(value) } : rest);
    }, `Affection de ${aiCast[step.who ?? 'zia'].name}`, `aff.${key}`);
    affection.dataset.ziaAffection = key;
    const body: Node[] = [];
    if (step.text !== undefined) {
      const text = h('textarea', { value: step.text, rows: 2, maxLength: 200 });
      text.setAttribute('aria-label', `Ce que dit ${aiCast[step.who ?? 'zia'].name}`);
      text.dataset.termKey = `text.${key}`;
      text.dataset.ziaText = key;
      text.onchange = () => { const value = text.value.trim(); if (value) set({ ...step, text: value }); };
      body.push(text, spokenValues(text, room.memories ?? []));
    } else if (step.say) {
      body.push(choice([...ziaIntents.map(intent => [intent, ZIA_INTENTS[intent]] as const), ...(room.ziaReplies ?? []).map(reply => [reply.id, reply.label] as const)], step.say,
        value => set({ ...step, say: value }), 'Réplique type', `say.${key}`));
      if (step.say === 'direction') {
        body.push(choice(ziaDirections.map(direction => [direction, `${ZIA_DIRECTIONS[direction].symbol} ${ZIA_DIRECTIONS[direction].words}`] as const), step.direction ?? 'up',
          value => set({ ...step, direction: value as ZiaDirection }), 'Direction', `dir.${key}`));
      }
      const sample = ziaSays(step.say, step.mood ?? 'neutral', 0, room.ziaReplies, step.direction, step.who);
      if (sample) body.push(h('small', { className: 'zia-sample', textContent: `ex. « ${sample.text} »` }));
    } else body.push(h('small', { className: 'zia-sample', textContent: 'Elle ne dit rien : son humeur change.' }));
    const answers = h('div', { className: 'zia-answers' });
    (step.choices ?? []).forEach((answer, at) => {
      const label = input(answer.label, value => {
        const clean = value.trim().slice(0, 40);
        if (clean) set({ ...step, choices: step.choices!.map((item, index) => (index === at ? { ...item, label: clean } : item)) });
      }, 'text', 'Réponse du joueur', `answer.${key}.${at}`);
      label.dataset.ziaAnswer = `${key}.${at}`;
      const next = reactionsOn(room, answer.send)[0];
      const follow = next
        ? button(`→ ${next.label}`, () => host.choose(next.id), 'Ouvrir la suite de cette réponse', { ziaFollow: next.id })
        : h('small', { textContent: `→ envoie « ${answer.send} » (personne n’écoute)` });
      const drop = button('✕', () => {
        const rest = step.choices!.filter((_, index) => index !== at);
        const plain = omit(step, 'choices');
        set(rest.length ? { ...step, choices: rest } : plain, 'Réponse retirée (sa suite reste dans la liste).');
      }, 'Retirer ce bouton');
      answers.append(h('span', { className: 'zia-answer' }, label, follow, drop));
    });
    if ((step.choices?.length ?? 0) < ZIA_LIMITS.choices && step.text !== undefined) {
      answers.append(button('+ réponse du joueur', () => putRoom(current => addAnswer(current, reaction.id, path, `Réponse ${(step.choices?.length ?? 0) + 1}`, 'D’accord.'), 'Réponse ajoutée, avec la réplique de ZIA qui suit.'),
        'Un bouton de plus pour le joueur, et ce que ZIA répond', { ziaAddAnswer: key }));
    }
    // Lot IA-3 (docs/96): who of the cast writes; lot ALL-IA: each has her own affection.
    const who = step.who ?? 'zia';
    const speaker = choice(aiCastIds.map(id => [id, aiCast[id].name] as const), who, value => {
      const rest = omit(step, 'who');
      set(value === 'zia' ? rest : { ...rest, who: value as AiCastId }, `${aiCast[value as AiCastId].name} parle.`);
    }, 'Qui écrit', `who.${key}`);
    speaker.dataset.ziaWho = key;
    speaker.className = 'zia-who';
    speaker.style.color = aiCast[who].ink;
    const node = h('div', { className: 'zia-bubble', dataset: { mood: step.mood ?? 'neutral', who } },
      h('div', { className: 'zia-bubble-head' }, speaker, kind, mood, affection), ...body, answers);
    node.style.setProperty('--cast-ink', aiCast[who].ink);
    return node;
  };
  drawSteps(reaction.do, [], thread);
  const end = reaction.do.length;
  const mine = owner === 'zia' ? {} : { who: owner as Exclude<AiCastId, 'zia'> };
  const addBar = h('div', { className: 'zia-add-bar' },
    button(`+ ${ownerName} dit`, () => setSteps(insertStep(reaction.do, [end], { do: 'zia', text: '…', ...mine }), `${ownerName} dit une phrase de plus.`), 'Une bulle de plus', { ziaAddLine: '' }),
    button('+ Question oui / non', () => putRoom(current => addQuestion(current, reaction.id, [end], 'Tu es d’accord ?', [
      { label: 'Oui', reply: 'Parfait !', mood: 'happy', affection: 5 }, { label: 'Non', reply: 'Tant pis…', mood: 'sulky', affection: -5 },
    ], owner), `Question ajoutée : deux boutons, et la réponse de ${ownerName} à chacun (dans la liste à gauche).`), `${ownerName} pose une question ; le joueur répond par un bouton`, { ziaAddQuestion: '' }),
    button('+ Réplique type', () => setSteps(insertStep(reaction.do, [end], { do: 'zia', say: 'bravo', ...mine }), 'Réplique type ajoutée : une phrase tirée au hasard selon son humeur.'), 'Oui, non, bravo, boude, direction… dits selon son humeur', { ziaAddSay: '' }),
    button('+ Pause', () => setSteps(insertStep(reaction.do, [end], { do: 'wait', seconds: 2 })), 'Attendre avant la suite', { ziaAddPause: '' }),
    button('+ Réseau', () => setSteps(insertStep(reaction.do, [end], { do: 'zia-network', value: 0 })), 'Couper ou rendre le réseau de ZIA', { ziaAddNetwork: '' }));
  const title = input(reaction.label, value => { const clean = value.trim().slice(0, 80); if (clean) put({ ...reaction, label: clean }, 'Renommé.'); }, 'text', 'Nom de l’échange', `label.${reaction.id}`);
  title.className = 'zia-title';
  title.dataset.ziaLabel = '';
  panel.append(h('div', { className: 'zia-thread-head' }, title, h('p', { className: 'term-hint', textContent: `Quand ${whenWords(room, reaction)}${reaction.if ? `, si ${conditionText(room, reaction.if)}` : ''}.` })), thread, addBar);

  // ---- Right: when, how often, then the phone ----------------------------------------------------
  // Lot DG-4: an exchange that only speaks becomes a dialogue (nodes in « Dialogues »).
  if (convertible(reaction)) {
    settings.append(h('section', { className: 'zia-convert' },
      h('p', { className: 'term-hint', textContent: 'Cet échange ne fait que parler : il peut devenir un dialogue en nœuds. Orchestrer garde son moment et le lance.' }),
      button('Convertir en dialogue', () => {
        const current = host.room();
        const made = current ? exchangeToDialogue(current, reaction.id) : undefined;
        if (!made) { host.report('Cet échange ne peut pas devenir un dialogue.'); return; }
        if (host.commit(made.room)) {
          host.report(`Dialogue « ${made.dialogue.label} » créé${made.absorbed.length ? ` (avec ${made.absorbed.length} suite${made.absorbed.length > 1 ? 's' : ''})` : ''} ; Ctrl+Z pour revenir.`);
          host.openDialogue?.(made.dialogue.id);
        }
      }, 'Transformer cet échange (et les suites de ses réponses qui ne font que parler) en dialogue', { ziaConvert: '' })));
  }
  settings.append(h('h3', { textContent: 'Réglages de l’échange' }), ...whenFields(room, reaction),
    field('Une seule fois par partie', check(reaction.once === true, value => { const rest = omit(reaction, 'once'); put(value ? { ...rest, once: true } : rest); }, 'Une seule fois par partie', `once.${reaction.id}`)),
    field('Activé', check(reaction.enabled !== false, value => { const rest = omit(reaction, 'enabled'); put(value ? rest : { ...rest, enabled: false }); }, 'Activé', `on.${reaction.id}`)),
    button('Supprimer l’échange', () => { putRoom(current => removeExchange(current, reaction.id), 'Échange supprimé (avec les suites de ses réponses) ; Ctrl+Z pour revenir.'); host.choose(undefined); }, 'Retire l’échange et les suites de ses réponses', { ziaRemoveExchange: '' }),
    h('h3', { textContent: 'Sur le téléphone' }), phone(room, reaction, owner));
}

/** « Quand … » of an exchange, in words. */
function whenWords(room: Room, reaction: Reaction) {
  return reaction.when.map(trigger => triggerText(room, trigger)).join(' ou ');
}

/** A trigger of the simple kinds, filled with the room's first fitting object. */
function defaultTrigger(room: Room, kind: SimpleTrigger): Trigger {
  const operable = room.entities.find(entity => entity.mechanism)?.id ?? room.entities[0]?.id ?? 'objet';
  if (kind === 'activated' || kind === 'turns-on') return { on: kind, entity: operable };
  if (kind === 'message') return { on: 'message', message: 'zia-message' };
  if (kind === 'every') return { on: 'every', seconds: 30 };
  return { on: kind };
}

/** The first trigger edited simply; a trigger of another kind is read here and set in « Orchestrer ». */
function whenFields(room: Room, reaction: Reaction): Node[] {
  // Lot DG-4 (greg 2026-12-17, docs/98): the ZIA tab no longer sets when she speaks.
  const line = h('p', { className: 'term-hint', textContent: `Quand ${whenWords(room, reaction)}. Ce moment se règle dans « Orchestrer » (même réaction).` });
  line.dataset.ziaWhenRead = '';
  return [line];
}

/** Lot ZA-1, kept for the record: the trigger edited from the ZIA tab, before DG-4. */
export function whenEditor(room: Room, reaction: Reaction, put: (next: Reaction, done?: string) => boolean): Node[] {
  const trigger = reaction.when[0]!;
  const simple = (trigger.on in SIMPLE_TRIGGER_WORDS) && reaction.when.length === 1;
  if (!simple) return [h('p', { className: 'term-hint', textContent: `Quand ${whenWords(room, reaction)}. Ce moment se règle dans « Orchestrer » (même réaction).` })];
  const setTrigger = (next: Trigger) => put({ ...reaction, when: [next] }, 'Moment changé.');
  const kind = choice(Object.entries(SIMPLE_TRIGGER_WORDS).map(([value, words]) => [value, words] as const), trigger.on,
    value => setTrigger(defaultTrigger(room, value as SimpleTrigger)), 'Quand', `when.${reaction.id}`);
  kind.dataset.ziaWhen = '';
  const fields: Node[] = [field('Quand', kind)];
  if (trigger.on === 'activated' || trigger.on === 'turns-on') {
    const objects = room.entities.filter(entity => entity.mechanism).map(entity => [entity.id, entity.label] as const);
    fields.push(field('Objet', choice(objects, trigger.entity, value => setTrigger({ ...trigger, entity: value }), 'Objet', `entity.${reaction.id}`)));
  } else if (trigger.on === 'message') {
    fields.push(field('Message', input(trigger.message, value => { if (/^[a-z][a-z0-9-]{0,62}$/.test(value)) setTrigger({ ...trigger, message: value }); }, 'text', 'Message', `message.${reaction.id}`)));
  } else if (trigger.on === 'every') {
    fields.push(field('Toutes les (s)', input(trigger.seconds, value => { const seconds = Number(value.replace(',', '.')); if (seconds > 0) setTrigger({ ...trigger, seconds }); }, 'number', 'Secondes', `every.${reaction.id}`)));
  }
  return fields;
}

/** Her lines as the player reads them on the phone (the first ones, without waiting). */
function phone(room: Room, reaction: Reaction, owner: AiCastId) {
  const screen = h('div', { className: 'zia-phone-screen' });
  let seq = 0;
  for (const step of reaction.do) {
    if (step.do !== 'zia') continue;
    const text = step.text ?? (step.say ? ziaSays(step.say, step.mood ?? 'neutral', seq++, room.ziaReplies, step.direction, step.who)?.text : undefined);
    if (text) screen.append(h('p', { className: 'zia-phone-line', textContent: startText(text, room.memories) }));
    if (step.choices?.length) screen.append(h('div', { className: 'zia-phone-choices' }, ...step.choices.map(answer => h('span', { textContent: answer.label }))));
  }
  if (!screen.childElementCount) screen.append(h('p', { className: 'term-hint', textContent: 'Rien à lire.' }));
  const frame = h('div', { className: 'zia-phone' }, h('div', { className: 'zia-phone-top', textContent: aiCast[owner].name }), screen);
  frame.dataset.ziaPhone = '';
  return frame;
}

/**
 * « Modèles en un clic » (lot ZA-2): whole exchanges to place, each asking only what it needs
 * (an object, a statistic, a direction). Placed, the new exchange opens in « Échanges ».
 */
export function renderTemplates(host: ExchangesHost, panel: HTMLElement, open: (id: string) => void) {
  const room = host.room();
  if (!room) return;
  const objects = room.entities.filter(entity => entity.mechanism).map(entity => [entity.id, entity.label] as const);
  const cards = ZIA_TEMPLATES.map(template => {
    const input: { object?: string; stat?: StatId; threshold?: number; direction?: ZiaDirection } = {};
    const fields: Node[] = [];
    if (template.needs.includes('object')) {
      input.object = objects[0]?.[0];
      fields.push(field('Objet', choice(objects, input.object, value => { input.object = value; }, 'Objet', `tpl.${template.id}.object`)));
    }
    if (template.needs.includes('stat')) {
      input.stat = 'bumps';
      input.threshold = 5;
      fields.push(field('Compteur', choice(statIds.map(id => [id, PLAY_STATS[id].label] as const), input.stat, value => { input.stat = value as StatId; }, 'Compteur', `tpl.${template.id}.stat`)),
        field('Seuil', input_(input.threshold, value => { const number = Number(value); if (number > 0) input.threshold = number; })));
    }
    if (template.needs.includes('direction')) {
      input.direction = 'ahead';
      fields.push(field('Direction', choice(ziaDirections.map(direction => [direction, `${ZIA_DIRECTIONS[direction].symbol} ${ZIA_DIRECTIONS[direction].words}`] as const), input.direction,
        value => { input.direction = value as ZiaDirection; }, 'Direction', `tpl.${template.id}.direction`)));
    }
    const add = button('Ajouter', () => {
      const current = host.room();
      if (!current) return;
      try {
        const made = template.make(current, input);
        if (host.commit(made.room)) { host.report(`Modèle « ${template.label} » ajouté : modifiez ses phrases au centre.`); open(made.id); }
      } catch (error) { host.report((error as Error).message); }
    }, template.summary, { ziaTemplate: template.id });
    const disabled = template.needs.includes('object') && !objects.length;
    add.disabled = disabled;
    return h('article', { className: 'zia-template' }, h('h4', { textContent: template.label }), h('p', { textContent: template.summary }), ...fields,
      disabled ? h('small', { textContent: 'Il faut un objet actionnable dans le niveau.' }) : '', add);
  });
  panel.append(h('div', { className: 'zia-thread-head' }, h('h3', { textContent: 'Modèles en un clic' }),
    h('p', { className: 'term-hint', textContent: 'Un échange complet, prêt à jouer : choisissez ce qu’il demande, « Ajouter », puis changez ses phrases.' })),
  h('div', { className: 'zia-templates' }, ...cards));
}

const input_ = (value: number, change: (value: string) => void) => input(value, change, 'number', 'Seuil');
