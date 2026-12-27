// REPLIQUES-1 (docs/192, greg 2026-12-25) : la base de discussion des cinq IA, par sujet, humeur et
// personnalité ; les mots-clés du niveau passent avant ; le jeu ne charge que les IA du niveau.
import { describe, expect, it } from 'vitest';
import { aiCastIds, type AiCastId } from '../src/content/ai-cast';
import { answerTyped, heardOut, remember, wordFamilies, type KeywordMemory } from '../src/content/zia-answers';
import { ziaKeywordsSchema, type ZiaKeywords } from '../src/content/zia-keywords';
import { TALK_RULES, talkThemes, type TalkTone } from '../src/content/talk/base';
import { TALK_GROUPS } from '../src/content/talk/groups';
import { ZIA_WORD_FAMILIES } from '../src/content/talk/families';
import { ZIA_AFFECTION_START, type ZiaMood } from '../src/content/zia';
import { mend } from '../src/content/talk/typos';
import { talk as zia } from '../src/content/talk/zia';
import { families, familiesOf } from '../src/runtime/families';
import { Dialogues, type DialogueHost } from '../src/runtime/dialogues';
import { Zia } from '../src/runtime/zia';
import { worldSnapshotSchema } from '../src/runtime/world-snapshot';

const voice = (who: AiCastId) => families.get(`talk_${who}`).talk;
const all: ZiaKeywords = { entries: [], talk: Object.fromEntries(aiCastIds.map(who => [who, {}])) };
const robot = [0, 0, 0] as const;

/** A conversation with one AI, her mood and affection kept as in the game. */
function talkTo(who: AiCastId, keywords = all, start: { mood?: ZiaMood; affection?: number } = {}) {
  let memory: KeywordMemory = { heard: {}, seq: 0 };
  const state = { mood: start.mood ?? 'neutral' as ZiaMood, affection: start.affection ?? ZIA_AFFECTION_START };
  const reader = { signal: () => undefined, memory: () => undefined, declared: () => undefined, clip: () => undefined, ziaMood: () => state.mood, ziaAffection: () => state.affection };
  return Object.assign((typed: string) => {
    const answer = answerTyped(keywords, typed, memory, reader, who, voice(who));
    memory = remember(memory, answer);
    state.mood = answer.mood ?? state.mood;
    state.affection = Math.max(0, Math.min(100, state.affection + (answer.affection ?? 0)));
    return answer;
  }, { state });
}

describe('base de discussion : le contenu', () => {
  it('chaque IA a une réponse à chaque sujet, dans sa voix, sans doublon ni phrase trop longue', () => {
    for (const who of aiCastIds) {
      const { lines } = voice(who);
      expect(Object.keys(lines).sort()).toEqual([...talkThemes].sort());
      for (const [theme, tones] of Object.entries(lines)) {
        for (const list of Object.values(tones)) {
          expect(list.length, `${who} ${theme}`).toBeGreaterThan(0);
          expect(list.length, `${who} ${theme}`).toBeLessThanOrEqual(6);
          for (const line of list) expect(line.length > 0 && line.length <= 200 && !line.includes('\''), line).toBe(true);
        }
      }
    }
    // Two AIs hardly ever say the same thing.
    const said = aiCastIds.map(who => new Set(Object.values(voice(who).lines).flatMap(tones => tones.warm)));
    for (const [at, one] of said.entries()) for (const other of said.slice(at + 1)) expect([...one].filter(line => other.has(line)).length).toBeLessThanOrEqual(3);
  });

  it('chaque sujet a ses mots ou répond à une question ; le Lab les range tous une fois', () => {
    const ids = new Set(ZIA_WORD_FAMILIES.map(family => family.id));
    expect(ids.size).toBe(ZIA_WORD_FAMILIES.length);
    for (const id of ids) expect(TALK_RULES, id).toHaveProperty(id);
    expect(talkThemes.filter(theme => !ids.has(theme)).sort()).toEqual(['aide-non', 'aide-oui', 'autre', 'blague-bide', 'blague-rire', 'ca-va-bien', 'ca-va-mal', 'devinette-juste', 'devinette-rate',
      'ennui-non', 'ennui-oui', 'histoire-suite', 'question', 'secret-non', 'secret-oui']);
    expect(TALK_GROUPS.flatMap(group => group.themes).sort()).toEqual([...talkThemes].sort());
    expect(ziaKeywordsSchema.safeParse({ entries: [], families: ZIA_WORD_FAMILIES.slice(0, 16) }).success).toBe(true);
    expect(ZIA_WORD_FAMILIES.every(family => family.words.every(word => /^[a-z0-9 ]+$/.test(word)))).toBe(true);
  });
});

describe('base de discussion : ce que le joueur écrit', () => {
  it.each([
    ['Salut !', 'salut'], ['Salut, ça va ?', 'ca-va'], ['Ça va pas du tout', 'tristesse'], ['Bleu ?', 'allo'], ['Bleu, tu es là ?', 'allo'],
    ['Qui es-tu ?', 'question-zia'], ['Où est ZIA ?', 'autres-ia'], ['tu connais Rouge ?', 'autres-ia'], ['C’est qui BIG Z ?', 'big-z'],
    ['Merci pour la porte', 'merci'], ['Oui, la porte est fermée', 'porte'], ['Je trouve pas la sortie', 'chemin'], ['j’ai trouvé !', 'joie'],
    ['t’es nul', 'insulte'], ['tu n’es pas nul', 'compliment'], ['tu n’es pas très drôle', 'insulte'], ['pas mal', 'compliment'],
    ['J’ai peur dans le noir', 'peur'], ['j’ai même pas peur', 'joie'], ['il fait noir ici', 'lumiere'], ['je suis bloqué', 'aide'],
    ['Quel est le code ?', 'code'], ['raconte-moi une blague', 'blague'], ['je m’ennuie', 'ennui'], ['j’ai faim', 'manger'], ['un slime me suit', 'ennemi'],
    ['l’ascenseur ne marche pas', 'panne'], ['je suis tombé dans un trou', 'chute'], ['Pourquoi ?', 'pourquoi'], ['xylophone ?', 'question'], ['xylophone', 'autre'],
  ])('« %s » parle de : %s', (typed, theme) => {
    expect(talkTo('bleu')(typed).theme).toBe(theme);
  });

  it('le même sujet ne donne pas deux fois de suite la même phrase, et la 3e fois se remarque', () => {
    const say = talkTo('zia');
    const said = [1, 2, 3].map(() => say('bonjour').text);
    expect(new Set(said).size).toBe(3);
    expect(said[2]).toContain('3');
  });

  it('l’humeur et l’affection changent la réponse, chacune à sa façon', () => {
    for (const who of aiCastIds) {
      const lines = voice(who).lines.merci;
      expect(lines.warm).toContain(talkTo(who)('merci').text);
      expect(lines.low).toContain(talkTo(who, all, { mood: 'angry' })('merci').text);
      expect(lines.close).toContain(talkTo(who, all, { affection: 80 })('merci').text);
      expect(voice(who).lines.salut.low).toContain(talkTo(who, all, { affection: 10 })('bonjour').text);
    }
    expect(talkTo('roux')('merci').affection).toBeGreaterThan(talkTo('gris')('merci').affection!);
  });

  it('les insultes montent, elle boude, reste vexée, et les excuses la radoucissent', () => {
    const say = talkTo('bleu');
    expect(['nul', 'idiot', 'débile'].map(text => say(text).mood)).toEqual(['angry', 'angry', 'sulky']);
    expect(voice('bleu').lines.porte.low).toContain(say('la porte').text);
    expect(say.state.mood).toBe('sulky');
    const before = say.state.affection;
    expect(voice('bleu').lines.excuse.low).toContain(say('désolé').text);
    expect(say.state.mood).toBe('neutral');
    expect(say.state.affection).toBe(before + 15);
  });

  it('énervée, elle se calme dès qu’on parle d’autre chose', () => {
    const say = talkTo('zia');
    say('idiote');
    say('il y a une machine');
    expect(say.state.mood).toBe('neutral');
  });

  it('« oui » et « non » répondent à sa question juste après, pas plus tard', () => {
    const say = talkTo('gris');
    expect(say('aide-moi').theme).toBe('aide');
    expect(say('oui').theme).toBe('aide-oui');
    expect(say('oui').theme).toBe('oui');
    say('je m’ennuie');
    expect(say('non merci').theme).toBe('ennui-non');
  });
});

describe('base de discussion : les échanges qui rebondissent (REPLIQUES-3)', () => {
  it.each([
    ['une devinette', 'devinette'], ['raconte-moi une histoire', 'histoire'], ['raconte-moi une blague', 'blague'], ['tu rêves ?', 'reve'], ['tu mens !', 'confiance'], ['je sais pas', 'sais-pas'],
    ['je sais pas où aller', 'chemin'], ['tu me prends en photo ?', 'photo'], ['c’est quoi ta couleur préférée ?', 'couleur'], ['combien font 2 et 2', 'calcul'], ['on fait la course ?', 'vitesse'],
    ['j’entends un bruit bizarre', 'bruit'], ['j’ai froid', 'chaleur'], ['il fait froid', 'dehors'], ['je suis tombé dans l’eau', 'chute'], ['ça pue ici', 'menage'], ['à ton avis ?', 'avis'], ['tu es où ?', 'ou-es-tu'],
    ['il reste quoi ?', 'suite'], ['souhaite-moi bonne chance', 'chance'], ['tu me promets ?', 'promesse'], ['apprends-moi un truc', 'savoir'], ['ne m’oublie pas', 'oubli'],
    ['s’il te plaît', 'plait'], ['ouvre la porte s’il te plaît', 'porte'], ['c’est un ordre', 'ordre'], ['tu parles anglais ?', 'langue'], ['tu aimes le foot ?', 'sport'], ['je veux sortir', 'liberte'],
    ['tu es bizarre', 'bizarre'], ['tu es jalouse ?', 'jalousie'], ['je préfère Bleu', 'jalousie'], ['ça va pas bien', 'tristesse'], ['tu es une vraie personne ?', 'vie-ia'],
  ])('« %s » parle de : %s', (typed, theme) => {
    expect(talkTo('zia')(typed).theme).toBe(theme);
  });

  it.each([
    [['ça va ?', 'bien'], 'ca-va-bien'], [['ça va ?', 'super !'], 'ca-va-bien'], [['ça va ?', 'bien et toi ?'], 'ca-va'], [['ça va ?', 'ça va ?'], 'ca-va'], [['ça va ?', 'pas top'], 'ca-va-mal'], [['ça va ?', 'non', 'oui'], 'blague'],
    [['une blague', 'mdr'], 'blague-rire'], [['une blague', 'pas drôle'], 'blague-bide'], [['une blague', 'encore'], 'blague'], [['une blague', 'haha', 'une autre !'], 'blague'], [['une blague', 'connard'], 'insulte'],
    [['une histoire', 'et après ?'], 'histoire-suite'], [['une histoire', 'oui', 'et ensuite ?'], 'histoire-suite'], [['un secret ?', 'promis'], 'secret-oui'], [['un secret ?', 'non merci'], 'secret-non'],
    [['on joue ?', 'oui'], 'devinette'], [['une anecdote', 'encore une'], 'savoir'], [['une histoire', 'je cherche la porte'], 'porte'],
  ])('%j : elle suit le fil (%s)', (typed, theme) => {
    const say = talkTo('zia');
    expect(typed.map(text => say(text).theme).at(-1)).toBe(theme);
  });

  it('chaque IA a trois devinettes : la bonne réponse gagne, une mauvaise donne la solution de celle-là', () => {
    for (const who of aiCastIds) {
      const { lines, riddles } = voice(who);
      expect(riddles.length).toBe(lines.devinette.warm.length);
      expect(lines['devinette-rate'].warm.length).toBe(riddles.length);
      riddles.forEach((words, at) => {
        const ask = () => {
          const say = talkTo(who);
          // The riddles before this one, left unanswered.
          for (let n = 0; n <= at; n++) say('une devinette');
          return say;
        };
        for (const word of words) expect(ask()(`c’est ${word}`).theme, `${who} ${word}`).toBe('devinette-juste');
        for (const wrong of ['je sais pas', 'xylophone', 'une porte']) expect(ask()(wrong), wrong).toMatchObject({ theme: 'devinette-rate', text: lines['devinette-rate'].warm[at] });
        expect(ask()('au revoir').theme).toBe('au-revoir');
      });
      const say = talkTo(who);
      say('une devinette');
      say('je sais pas');
      expect(say('une autre').text).toBe(lines.devinette.warm[1]);
    }
  });

  it('une devinette réécrite par le niveau n’est pas jugée, un rebond coupé non plus', () => {
    const own: ZiaKeywords = { entries: [], talk: { zia: { lines: { devinette: { warm: ['Qui dort dans la cave ?'] } } } } };
    const say = talkTo('zia', own);
    say('une devinette');
    expect(say('xylophone').theme).toBe('autre');
    const cut = talkTo('zia', { entries: [], talk: { zia: { off: ['devinette-rate'] } } });
    cut('une devinette');
    expect(cut('xylophone').theme).toBe('autre');
  });
});

describe('base de discussion : les réglages du niveau', () => {
  const keywords = ziaKeywordsSchema.parse({
    entries: [{ id: 'porte-rouge', words: ['porte'], text: 'Celle-là, je l’ouvre.', send: 'ouvre', who: 'bleu' }],
    talk: { bleu: { off: ['blague'], lines: { merci: { warm: ['Merci à toi !'] } } } },
  });

  it('un mot-clé passe avant, un sujet réécrit garde les autres humeurs, un sujet coupé se tait', () => {
    expect(talkTo('bleu', keywords)('la porte')).toMatchObject({ text: 'Celle-là, je l’ouvre.', send: 'ouvre' });
    expect(talkTo('bleu', keywords)('merci').text).toBe('Merci à toi !');
    expect(voice('bleu').lines.merci.low).toContain(talkTo('bleu', keywords, { mood: 'angry' })('merci').text);
    expect(talkTo('bleu', keywords)('une blague').theme).toBe('autre');
  });

  it('la phrase par défaut et le « n’importe quoi » de l’auteur remplacent seulement son « pas compris »', () => {
    const own: ZiaKeywords = { entries: [], talk: { bleu: {} }, fallbacks: { bleu: 'Parle plus fort.' } };
    expect(talkTo('bleu', own)('xylophone').text).toBe('Parle plus fort.');
    expect(talkTo('bleu', own)('merci').theme).toBe('merci');
    const any: ZiaKeywords = { entries: [{ id: 'tout', words: [], match: 'anything', text: 'Tout.', who: 'bleu' }], talk: { bleu: {} } };
    expect(talkTo('bleu', any)('xylophone').text).toBe('Tout.');
    expect(talkTo('bleu', any)('merci').theme).toBe('merci');
  });

  it('les mots ajoutés à une famille servent aussi à la base', () => {
    const extra: ZiaKeywords = { entries: [], talk: { zia: {} }, families: [{ id: 'usine', label: 'Le lieu', words: ['hangar'] }] };
    expect(talkTo('zia', extra)('ce hangar').theme).toBe('usine');
    expect(wordFamilies(extra).find(family => family.id === 'usine')!.words).toContain('hangar');
  });
});

describe('base de discussion : dans le jeu', () => {
  it('le téléphone : sa réponse, son humeur, son affection, la suite d’une question, sauvés', () => {
    const zia = new Zia(undefined, []);
    zia.setNetwork(3);
    expect(zia.type('merci', 1, robot, all, undefined, 'roux')).toBe('');
    expect(voice('roux').lines.merci.warm).toContain(zia.state.posts.at(-1)!.text);
    expect(zia.affectionOf('roux')).toBe(58);
    expect(zia.babbled).toBe(false);
    zia.type('aide', 2, robot, all, undefined, 'roux');
    const again = new Zia(undefined, []);
    again.restore(worldSnapshotSchema.shape.zia.parse(JSON.parse(JSON.stringify(zia.snapshot()))) as never);
    again.setNetwork(3);
    again.type('oui', 3, robot, all, undefined, 'roux');
    expect(voice('roux').lines['aide-oui'].warm).toContain(again.state.posts.at(-1)!.text);
    again.type('xylophone', 4, robot, all, undefined, 'roux');
    expect(again.babbled).toBe(true);
  });

  it('une question de dialogue avec « elle répond et attend » laisse passer les autres mots', () => {
    const node = (chat: boolean) => ({ kind: 'typed' as const, id: 'q', outs: [{ label: 'rouge', words: ['rouge'], send: 'juste' }], ...(chat ? { chat: true as const } : {}) });
    const run = (chat: boolean) => {
      const sent: string[] = [];
      const host: DialogueHost = { post: () => 1, answered: () => undefined, mood: () => {}, send: message => sent.push(message), holds: () => true, network: () => 3 };
      const dialogues = new Dialogues([{ id: 'd', label: 'd', nodes: [{ kind: 'start', id: 's', next: 'q' }, node(chat)] }]);
      dialogues.start('d');
      dialogues.step(0, host);
      return { sent, host, dialogues };
    };
    const chatty = run(true);
    expect(chatty.dialogues.typed('une blague ?', 1, chatty.host)).toBe(false);
    expect(chatty.dialogues.awaits()).toEqual(['zia']);
    expect(chatty.dialogues.typed('le rouge', 2, chatty.host)).toBe(true);
    expect(chatty.sent).toEqual(['juste']);
    const strict = run(false);
    expect(strict.dialogues.typed('une blague ?', 1, strict.host)).toBe(true);
    expect(strict.dialogues.active).toBe(false);
  });

  it('un niveau ne charge que les IA à qui il donne la parole', () => {
    const quiet = { settings: { capabilities: { camera: 'off', projector: 'off' } } };
    const used = (level: object) => families.usedBy({ ...quiet, ...level }).filter(id => id.startsWith('talk') || id === 'ai');
    expect(used({ reactions: [{ do: [{ do: 'zia', text: 'Bonjour' }] }] })).toEqual(['ai']);
    expect(used({ ziaKeywords: { entries: [] } })).toEqual(['ai', 'talk']);
    expect(used({ ziaKeywords: { entries: [], talk: { zia: {}, bleu: {} } } })).toEqual(['ai', 'talk', 'talk_typos', 'talk_zia', 'talk_bleu']);
    expect(used({ dialogues: [{ nodes: [{ kind: 'typed' }] }] })).toEqual(['ai', 'talk']);
  });

  it('chaque ton annoncé existe chez chaque IA', () => {
    const tones: TalkTone[] = ['warm', 'teasing', 'low', 'close', 'again'];
    for (const who of aiCastIds) for (const tone of tones) expect(Object.values(voice(who).lines).some(lines => lines[tone]), `${who} ${tone}`).toBe(true);
  });
});

describe('fautes de frappe du joueur (REPLIQUES-2)', () => {
  const quiet = { heard: {}, seq: 0 };
  const base = { entries: [], talk: { zia: {} } } as ZiaKeywords;
  const ask = (text: string, keywords = base, mending: typeof mend | undefined = mend) => answerTyped(keywords, text, quiet, undefined, 'zia', zia, mending);

  it.each([
    ['bonojur', 'salut'], ['slt', 'salut'], ['mercii', 'merci'], ['Salut, une balgue ?', 'blague'], ['musiqe', 'musique'],
    ['je suis tritse', 'tristesse'], ['je mennuie', 'ennui'], ['jmennuie', 'ennui'], ['koi de neuf', 'ca-va'], ['sa va ?', 'ca-va'], ['asenceur', 'machines'], ['c quoi ce truc', 'pourquoi'], ['dsl', 'excuse'],
  ])('« %s » : elle comprend', (text, theme) => {
    expect(ask(text).theme).toBe(theme);
    expect(ask(text).read).toBeDefined();
  });

  it.each(['ma mère est malade', 'il y a un poste', 'vous connaissez Paul', 'la boule', 'un manteau'])('« %s » : un mot juste reste tel quel', text => {
    expect(ask(text).read).toBeUndefined();
  });

  it('sans la réparation, chargée avec une base seulement, les mots restent ceux écrits', () => {
    expect(answerTyped(base, 'balgue', quiet, undefined, 'zia', zia).theme).toBe('autre');
    expect(familiesOf({ ziaKeywords: base })).toContain('talk_typos');
    expect(familiesOf({ ziaKeywords: { entries: [{ id: 'a', words: ['plante'], text: 'Oui.' }] } })).not.toContain('talk_typos');
  });

  it('un mot-clé du niveau et une réponse attendue supportent une faute, un code jamais', () => {
    const level = { ...base, entries: [{ id: 'plante', words: ['philodendron'], text: 'Bien vu.' }, { id: 'secret', words: ['sesame'], match: 'code', text: 'Ouvert.' }] } as ZiaKeywords;
    expect(ask('le philodendorn', level).entry?.id).toBe('plante');
    expect(ask('sesame', level).entry?.id).toBe('secret');
    expect(ask('sesmae', level).entry).toBeUndefined();
    const node = (match?: 'code') => ({ kind: 'typed' as const, id: 'n', outs: [{ label: 'juste', words: ['philodendron'], ...(match ? { match } : {}) }] });
    expect(heardOut(node(), 'un philodendorn', wordFamilies(base), mend)).toBe(0);
    expect(heardOut(node(), 'un philodendorn', wordFamilies(base))).toBe(-1);
    expect(heardOut(node('code'), 'philodendorn', wordFamilies(base), mend)).toBe(-1);
  });
});
