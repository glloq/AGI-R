// Complexe, base of discussion (docs/192): ZIA and Bleu answer whatever the player writes on the phone,
// each in her voice; the keywords of the level still go first, and no other AI is loaded.
import { expect, test } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { familiesOf } from '../src/runtime/families';
import { World } from '../src/runtime/world';
import { talk as bleu } from '../src/content/talk/bleu';
import { talk as zia } from '../src/content/talk/zia';

const spoken = (lines: object) => Object.values(lines).flat() as string[];

test('Complexe : ZIA et Bleu répondent à des sujets variés, chacune dans sa voix', () => {
  const world = new World(complexeRoom());
  world.zia.setNetwork(3);
  const ask = (text: string, to?: 'bleu') => {
    expect(world.apply({ type: 'zia-type', text, ...(to ? { to } : {}) })).toBe(true);
    return world.zia.state.posts.at(-1)!;
  };
  for (const [text, theme] of [['Raconte une blague', 'blague'], ['Tu aimes la musique ?', 'musique'], ['Je suis triste', 'tristesse'], ['Qui est Rouge ?', 'autres-ia']] as const) {
    expect(spoken(zia.lines[theme]), `ZIA, ${theme}`).toContain(ask(text).text);
    const post = ask(text, 'bleu');
    expect(post.who).toBe('bleu');
    expect(spoken(bleu.lines[theme]), `Bleu, ${theme}`).toContain(post.text);
  }
  // The level's own words go first, a slip or not (REPLIQUES-2).
  expect(ask('Quel est le code ?').text).toContain('pièce sombre');
  expect(spoken(bleu.lines.blague)).toContain(ask('une balgue', 'bleu').text);
});

test('Complexe : seules les bases de ZIA et de Bleu sont demandées par le niveau', () => {
  const room = complexeRoom();
  expect(Object.keys(room.ziaKeywords?.talk ?? {}).sort()).toEqual(['bleu', 'zia']);
  expect(familiesOf(room).filter(id => id.startsWith('talk')).sort()).toEqual(['talk', 'talk_bleu', 'talk_typos', 'talk_zia']);
});
