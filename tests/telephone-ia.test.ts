// Lot TEL-1 (docs/187) : une conversation par IA, dans le monde et dans la sauvegarde.
import { expect, it } from 'vitest';
import { Zia } from '../src/runtime/zia';
import { Dialogues, type DialogueHost } from '../src/runtime/dialogues';
import type { Dialogue } from '../src/content/dialogues';
import type { Entity } from '../src/content/room';
import { ZIA_LIMITS } from '../src/content/zia';

const here = [0, 0, 0] as const;

it('une IA bavarde n’efface pas la conversation d’une autre', () => {
  const zia = new Zia(undefined, []);
  zia.post({ do: 'zia', who: 'noir', text: 'Une seule question.' }, 0, here);
  for (let i = 0; i < ZIA_LIMITS.history + 10; i++) zia.post({ do: 'zia', text: `Message ${i}` }, i, here);
  expect(zia.state.posts.filter(post => post.who === 'noir').map(post => post.text)).toEqual(['Une seule question.']);
  expect(zia.state.posts.filter(post => !post.who)).toHaveLength(ZIA_LIMITS.history);
});

it('TEL-3 : les mots dits au haut-parleur n’effacent rien de la conversation', () => {
  const speaker = { id: 'hp', position: [0, 1, 1], mechanism: { type: 'speaker', message: '', tones: '', seconds: 2 } } as unknown as Entity;
  const zia = new Zia(undefined, [speaker], undefined, { zia: { speaker: true } });
  zia.post({ do: 'zia', text: 'Question ?', choices: [{ label: 'Oui', send: 'oui' }] }, 0, here);
  for (let i = 0; i < ZIA_LIMITS.history + 10; i++) zia.post({ do: 'zia', text: `Annonce ${i}` }, i, here);
  expect(zia.state.posts.filter(post => post.via === 'network').map(post => post.text)).toEqual(['Question ?']);
  expect(zia.state.posts.filter(post => post.via === 'speaker')).toHaveLength(ZIA_LIMITS.history);
});

it('les mots écrits à une IA ne répondent pas à la question d’une autre, et restent sous sa question', () => {
  const ask = (id: string, who: 'zia' | 'noir'): Dialogue => ({ id, label: id, who, nodes: [
    { kind: 'start', id: 'debut', next: 'demande' },
    { kind: 'typed', id: 'demande', text: `Question de ${who}`, outs: [{ label: 'oui', words: ['oui'], next: 'fin' }], other: { next: 'demande' } },
    { kind: 'end', id: 'fin' },
  ] }) as Dialogue;
  const zia = new Zia(undefined, []);
  const run = new Dialogues([ask('un', 'zia'), ask('deux', 'noir')]);
  const host: DialogueHost = {
    post: (step, channel) => { zia.post(step, 0, here, undefined, channel); return zia.state.seq; },
    answered: () => undefined, replied: (who, seq, text) => zia.replied(who, seq, text),
    mood: () => undefined, send: () => undefined, holds: () => false, network: () => 3,
  };
  run.start('un');
  run.start('deux');
  run.step(0, host);
  expect(run.awaits()).toEqual(['zia', 'noir']);
  expect(run.typed('oui', 1, host, 'bleu')).toBe(false);
  expect(run.typed('oui', 1, host, 'noir')).toBe(true);
  expect(run.awaits()).toEqual(['zia']);
  expect(zia.state.posts.map(post => [post.who ?? 'zia', post.replied])).toEqual([['zia', undefined], ['noir', 'oui']]);
});
