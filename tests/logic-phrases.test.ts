import { niveau1Room } from '../src/content/maps/niveau-1';
import { describe, expect, it } from 'vitest';
import { levelLogic } from '../src/content/level-logic';
import { logicPhrase, phraseGroups, phraseObjects, phraseStories, phraseWarnings } from '../src/content/logic-phrases';
import { planRoomGroups } from '../src/content/room-groups';
import { directAccueil } from './complexe-kit';

// ORCH-CLAIR (docs/174): the sentences « Orchestrer » opens on.
const complexe = directAccueil();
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

describe('the objects a sentence lights (ORCH-ÉCLAIR)', () => {
  const placed = new Set(complexe.entities.filter(item => !item.backstage).map(item => item.id));
  const lineOf = (key: string) => lines.find(line => `${line.system}:${line.key}` === key)!;
  it('gives each object of the view one role, what starts the chain first', () => {
    for (const line of chains) {
      const roles = phraseObjects(complexe, line);
      for (const [id, role] of roles) {
        expect(placed.has(id), line.key).toBe(true);
        if (line.objects.get(id)?.has('listens')) expect(role, line.key).toBe('when');
      }
      for (const id of line.objects.keys()) if (placed.has(id)) expect(roles.has(id), `${line.key} ${id}`).toBe(true);
    }
    expect([...phraseObjects(complexe, lineOf('reaction:bouton-rouge')).values()][0]).toBe('when');
  });
  it('lights what an animation moves in place of the animation, in a branch too', () => {
    const clip = complexe.animations!.clips.find(item => item.tracks.some(track => 'targets' in track && track.targets.some(id => placed.has(id))))!;
    const moved = clip.tracks.flatMap(track => ('targets' in track ? [...track.targets] : [])).find(id => placed.has(id))!;
    const reaction = { ...complexe.reactions![0]!, id: 'essai', do: [{ do: 'if', if: { all: [] }, then: [{ do: 'play', clip: clip.id }] }] } as unknown as NonNullable<typeof complexe.reactions>[number];
    const line = { ...lineOf('reaction:bouton-rouge'), key: 'essai', objects: new Map() };
    expect(phraseObjects({ ...complexe, reactions: [reaction] }, line).get(moved)).toBe('does');
  });
});

describe('the stories of a room (ORCH-GLOBAL)', () => {
  const stories = new Map(groups.map(group => [group.id, phraseStories(complexe, group.phrases)]));
  it('puts each sentence in one story, none lost, with a name and two sides', () => {
    for (const group of groups) {
      const list = stories.get(group.id)!;
      expect(list.flatMap(story => story.phrases.map(phrase => phrase.key)).sort()).toEqual(group.phrases.map(phrase => phrase.key).sort());
      expect(new Set(list.map(story => story.id)).size).toBe(list.length);
      for (const story of list) for (const part of [story.starts, story.effects, [story.label]]) { expect(part.length, story.id).toBeGreaterThan(0); expect(part.every(Boolean), story.id).toBe(true); }
    }
  });
  it('joins the links of a puzzle to it, and names the others after their object', () => {
    const list = stories.get('accueil')!;
    const doors = list.find(story => story.id === 'group:Portes')!;
    expect(doors.phrases.some(phrase => phrase.key.startsWith('rule:'))).toBe(true);
    expect(doors.effects.some(text => /^\d+ messages?$/.test(text))).toBe(true);
    expect(list.some(story => story.id.startsWith('object:'))).toBe(true);
    expect(list.length).toBeLessThan(groups.find(group => group.id === 'accueil')!.phrases.length / 2);
  });
});

it('says on a card what happens, not the wait before it, and tells two zones apart (ORCH-SIMPLE)', () => {
  const room = niveau1Room();
  const lines = levelLogic(room).sections.flatMap(section => section.lines).filter(line => line.system === 'reaction');
  const cards = phraseStories(room, phraseGroups(room, lines, [], () => undefined).flatMap(group => group.phrases));
  const said = cards.flatMap(card => [...card.starts, ...card.effects]);
  expect(said.filter(text => /^Attendre \d/.test(text))).toEqual([]);
  expect(said).not.toContain('Zone');
  expect(said.some(text => text.startsWith('Zone · '))).toBe(true);
});
