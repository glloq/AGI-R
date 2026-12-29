import { aiCast, aiCastIds, type AiCastId } from '../../content/ai-cast';
import { artworkIds } from '../../content/surface-materials';
import { ziaNetworkChoices } from '../../content/reaction-words';
import type { Step } from '../../content/reactions';
import { ZIA_DIRECTIONS, ZIA_LIMITS, ZIA_MOODS, ziaDirections, ziaMoods, ziaReplyChoices } from '../../content/zia';
import { spokenValues } from '../insert-value';
import { button, el, numberField, select, textArea, textField } from './reaction-dom';
import type { FieldsContext } from './reaction-step-fields';

type ZiaStep = Extract<Step, { do: 'zia' }>;

/** Names of the pictures of the game ZIA may send (lot Z-6): painted on demand, no file. */
const PICTURE_WORDS: Readonly<Record<(typeof artworkIds)[number], string>> = {
  landscape: 'paysage', abstract: 'image abstraite', portrait: 'portrait', city: 'ville', blueprint: 'plan technique', chart: 'graphique',
  map: 'carte', 'safety-poster': 'affiche de sécurité', 'robot-poster': 'affiche de robot', 'team-photo': 'photo d’équipe',
  'machine-photo': 'photo de machine', diagram: 'schéma', floppy: 'disquette soldée', 'plant-portrait': 'portrait de la plante verte', 'robot-force': 'publicité « force robotique »',
};

const toId = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^(?![a-z])/, 'r-').slice(0, 63) || 'reponse';

function without<T extends object>(item: T, ...fields: (keyof T)[]): T {
  const copy = { ...item };
  for (const field of fields) delete copy[field];
  return copy;
}

/**
 * The fields of « Une IA écrit » (ZIA or another AI of the cast, lot ORCH-IA) and « Réseau de ZIA » in « Orchestrer » (lots Z-3 to Z-7): her
 * words (written, or a line of an intent), her mood, a picture, and up to four answers, each the
 * message it sends to the reactions (« Quand « … » est envoyé »).
 */
export function ziaFields(context: FieldsContext, step: Step): { inline: (Node | string)[]; below: (Node | string)[] } | undefined {
  const { key, put } = context;
  const inline: (Node | string)[] = [];
  const below: (Node | string)[] = [];
  if (step.do === 'zia-network') {
    const { where, values, setWhere, setValue } = ziaNetworkChoices(context.room, step);
    if (where.length > 1) inline.push(select(`${key}.room`, where, step.room ?? '', id => put(setWhere(id)), 'Où le réseau change'));
    inline.push(select(`${key}.value`, values, String(step.value), value => put(setValue(value)), 'Réseau de ZIA'));
    return { inline, below };
  }
  if (step.do !== 'zia') return undefined;
  // Lot ORCH-IA (docs/124): who of the cast writes, first; absent is ZIA (no field written for her).
  const who: AiCastId = step.who ?? 'zia';
  const name = aiCast[who].name;
  const speaker = select(`${key}.who`, aiCastIds.map(id => [id, aiCast[id].name] as const), who,
    value => put(value === 'zia' ? without(step, 'who') : { ...step, who: value as AiCastId }), 'Qui parle');
  speaker.dataset.rxWho = who;
  speaker.style.color = aiCast[who].ink;
  speaker.style.background = aiCast[who].background;
  inline.push(speaker);
  const words = step.text !== undefined ? 'text' : step.say ? 'say' : 'none';
  inline.push(select(`${key}.words`, [['text', 'écrit'], ['say', 'dit une réplique type'], ['none', '(rien : change d’humeur)']], words, value => {
    const rest = without(step, 'text', 'say', 'direction');
    put(value === 'text' ? { ...rest, text: 'Bonjour R-01 !' } : value === 'say' ? { ...rest, say: 'hello' } : rest);
  }, `Ce que dit ${name}`));
  // Her words take the whole line, and as many as they need (docs/200): most are longer than a field.
  if (words === 'text') {
    const field = textArea(`${key}.text`, step.text ?? '', text => put(text ? { ...step, text } : without(step, 'text')), { label: `Message de ${name}`, max: 200 });
    below.push(field, spokenValues(field, context.room.memories ?? []));
  }
  if (words === 'say') {
    inline.push(select(`${key}.say`, ziaReplyChoices(context.room.ziaReplies), step.say ?? 'hello', value => put(value === 'direction' ? { ...step, say: value, direction: step.direction ?? 'ahead' } : without({ ...step, say: value }, 'direction')), 'Réplique type'));
    if (step.say === 'direction') inline.push(select(`${key}.direction`, ziaDirections.map(way => [way, `${ZIA_DIRECTIONS[way].symbol} ${ZIA_DIRECTIONS[way].words}`] as const), step.direction ?? 'ahead', value => put({ ...step, direction: value as ZiaStep['direction'] }), 'Direction montrée'));
  }
  const mood = select(`${key}.mood`, [['', 'humeur inchangée'], ...ziaMoods.map(item => [item, ZIA_MOODS[item].label] as const)], step.mood ?? '',
    value => put(value ? { ...step, mood: value as ZiaStep['mood'] } : without(step, 'mood')), `Humeur de ${name}`);
  const picture = select(`${key}.image`, [['', 'sans image'], ...artworkIds.map(item => [item, PICTURE_WORDS[item]] as const)], step.image ?? '',
    value => put(value ? { ...step, image: value as ZiaStep['image'] } : without(step, 'image')), 'Image envoyée');
  // ORCH-IA-2 (ALL-IA): each AI has her own affection for R-01; the step moves it (−100 to +100).
  const affection = numberField(`${key}.affection`, step.affection ?? 0, value => {
    const next = Math.max(-100, Math.min(100, Math.round(value)));
    put(next ? { ...step, affection: next } : without(step, 'affection'));
  }, { min: -100, max: 100, step: 5, label: `Affection de ${name} (+/−)` });
  below.push(el('div', { class: 'rx-row rx-sub' }, 'Humeur ', mood, ' · affection ', affection, ' · image ', picture));
  // The answers: a label shown on the phone, the message it sends.
  const choices = step.choices ?? [];
  choices.forEach((choice, index) => {
    const label = textField(`${key}.choice.${index}`, choice.label, text => {
      if (!text) return;
      const next = choices.map((item, at) => (at === index ? { label: text, send: item.send === toId(item.label) ? toId(text) : item.send } : item));
      put({ ...step, choices: next });
    }, { label: `Réponse ${index + 1}`, max: 40 });
    const send = textField(`${key}.send.${index}`, choice.send, text => { if (text) put({ ...step, choices: choices.map((item, at) => (at === index ? { ...item, send: toId(text) } : item)) }); },
      { label: `Message envoyé par la réponse ${index + 1}`, list: 'rx-messages', max: 60 });
    const remove = button('✕', { class: 'rx-icon-button', 'aria-label': `Retirer la réponse ${index + 1}`, title: 'Retirer cette réponse' }, () => {
      const rest = choices.filter((_, at) => at !== index);
      put(rest.length ? { ...step, choices: rest } : without(step, 'choices'));
    });
    below.push(el('div', { class: 'rx-row rx-sub', 'data-zia-choice': String(index) }, `Réponse ${index + 1} `, label, ' envoie ', send, remove));
  });
  if (choices.length < ZIA_LIMITS.choices) {
    below.push(el('div', { class: 'rx-row rx-sub' }, button('＋ Réponse', { 'data-key': `${key}.add-choice`, title: 'Le joueur choisit une réponse sur le téléphone (réseau bon ou moyen) : elle envoie un message aux réactions' }, () => {
      const label = ['Oui', 'Non', 'Peut-être', 'Plus tard'][choices.length] ?? 'Réponse';
      put({ ...step, choices: [...choices, { label, send: toId(`zia-${label}`) }] });
    })));
  }
  if (choices.length) below.push(el('p', { class: 'rx-note', text: 'Les réponses se choisissent sur le téléphone (touche C), avec un réseau bon ou moyen. Sans réseau, la question attend.' }));
  if (who !== 'zia') below.push(el('p', { class: 'rx-note', 'data-rx-who-note': who, text: `${name} a sa propre humeur, sa propre affection pour R-01 et ses répliques types à elle (conditions et déclencheurs du groupe « ${name} »).` }));
  return { inline, below };
}
