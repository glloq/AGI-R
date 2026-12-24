import { describe, expect, it } from 'vitest';
import { levelLogic } from '../src/content/level-logic';
import { logicPhrase, phraseGroups, phraseWarnings } from '../src/content/logic-phrases';
import { planRoomGroups } from '../src/content/room-groups';
import { direct } from './complexe-kit';

// ORCH-CLAIR (docs/174): the sentences « Orchestrer » opens on.
const complexe = direct();
const logic = levelLogic(complexe);
const lines = logic.sections.flatMap(section => section.lines);
const chains = lines.filter(line => line.system === 'reaction' || line.system === 'rule');
const pieces = planRoomGroups(complexe)!.groups;
const owner = new Map(pieces.flatMap(piece => piece.members.map(id => [id, piece.id] as const)));
const groups = phraseGroups(complexe, lines, pieces, id => owner.get(id), phraseWarnings(complexe, logic));

describe('the level in sentences', () => {
  it('says every reaction and every state link once, by room of the plan', () => {
    const said = groups.flatMap(group => group.phrases.map(phrase => phrase.key));
    expect(said.sort()).toEqual(chains.map(line => `${line.system}:${line.key}`).sort());
    expect(groups.map(group => group.id)).toEqual([...pieces.map(piece => piece.id), ''].filter(id => groups.some(group => group.id === id)));
  });
  it('puts a chain in the room of what starts it, not of what it commands', () => {
    const phrase = groups.find(group => group.phrases.some(item => item.key === 'reaction:bouton-rouge'))!;
    expect(phrase.id).toBe('accueil');
  });
  it('cuts the sentence in its trigger, its condition and its first actions, and counts the others', () => {
    for (const { phrases } of groups) for (const phrase of phrases) {
      expect(phrase.when, phrase.key).not.toBe('');
      expect(phrase.does.length, phrase.key).toBeGreaterThan(0);
      const reaction = complexe.reactions!.find(item => `reaction:${item.id}` === phrase.key);
      if (reaction) expect(phrase.does.length + phrase.more, phrase.key).toBe(reaction.do.length);
      expect(phrase.lead).toBe(reaction ? 'Quand' : 'Tant que');
    }
  });
  it('says a block waits for another reaction, and carries its checks', () => {
    const id = complexe.reactions![0]!.id;
    const room = { ...complexe, reactions: complexe.reactions!.map(item => (item.id === id ? { ...item, when: [], enabled: false as const } : item)) };
    const next = levelLogic(room);
    const line = next.sections.flatMap(section => section.lines).find(item => item.system === 'reaction' && item.key === id)!;
    const phrase = logicPhrase(room, line, phraseWarnings(room, next).get(`reaction:${id}`))!;
    expect(phrase.when).toBe('une autre réaction l’appelle');
    expect(phrase.warnings.join(' ')).toContain('désactivée');
  });
});
