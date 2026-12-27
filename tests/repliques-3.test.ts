// REPLIQUES-3 (docs/192, greg 2026-12-27) : les questions qui relancent le joueur, les modèles de
// dialogue joués jusqu'au bout, et Bleu qui relance dans Complexe.
import { describe, expect, it } from 'vitest';
import { aiCastIds, type AiCastId } from '../src/content/ai-cast';
import { CAST_LINES } from '../src/content/cast-lines';
import { DIALOGUE_MODEL_GROUPS, DIALOGUE_TEMPLATES, dialogueFromTemplate } from '../src/content/dialogue-templates';
import { dialogueSchema, exitTargets, nodeOuts, type Dialogue } from '../src/content/dialogues';
import { ziaKnows } from '../src/content/zia';
import { Dialogues, type DialogueHost } from '../src/runtime/dialogues';
import { families } from '../src/runtime/families';
import { worldSnapshotSchema } from '../src/runtime/world-snapshot';

families.get('talk');

/** Plays a dialogue as the game does, second after second. */
function play(dialogue: Dialogue) {
  const said: { who: AiCastId; text: string; channel: string }[] = [];
  const sent: string[] = [];
  const chosen = new Map<number, number>();
  const at = { time: 0, network: 3, affection: 0 };
  const host: DialogueHost = {
    post: (step, channel) => said.push({ who: step.who ?? 'zia', text: step.text ?? `(${step.say})`, channel }),
    answered: seq => chosen.get(seq), mood: (_who, _mood, by) => { at.affection += by ?? 0; }, send: message => sent.push(message), holds: () => true, network: () => at.network,
  };
  let dialogues = new Dialogues([dialogue]);
  dialogues.start(dialogue.id);
  const wait = (seconds: number) => { for (let n = 0; n < seconds; n++) { dialogues.step(at.time, host); at.time++; } };
  wait(1);
  return {
    said, sent, at, wait,
    get run() { return dialogues.state.runs[0]; },
    get dialogues() { return dialogues; },
    last: () => said.at(-1)!.text,
    pick(answer: number) { chosen.set(dialogues.state.runs[0]!.seq!, answer); wait(1); },
    write(text: string) { dialogues.typed(text, at.time, host); wait(1); },
    /** Saved, then loaded. */
    reload() {
      const saved = worldSnapshotSchema.shape.dialogues.parse(JSON.parse(JSON.stringify(dialogues.snapshot())));
      dialogues = new Dialogues([dialogue]);
      dialogues.restore(saved as never);
    },
  };
}
const model = (id: string, who?: AiCastId) => play(dialogueFromTemplate({ dialogues: [] }, id, who)!);

const question = (extra: object): Dialogue => dialogueSchema.parse({ id: 'q', label: 'q', nodes: [
  { kind: 'start', id: 'd', next: 'q' }, { kind: 'choice', id: 'q', text: 'Oui ?', choices: [{ label: 'Oui', next: 'fin' }], ...extra }, { kind: 'end', id: 'fin', send: 'fini' },
] });

describe('relancer un joueur qui ne répond pas', () => {
  it('elle relance le nombre de fois voulu, en notification, et la question attend toujours', () => {
    const game = play(question({ nudge: { after: 10, times: 2 } }));
    game.wait(8);
    expect(game.said.length).toBe(1);
    game.wait(60);
    expect(game.said.slice(1)).toEqual([{ who: 'zia', text: '(nudge)', channel: 'notify' }, { who: 'zia', text: '(nudge)', channel: 'notify' }]);
    expect(game.dialogues.waits(1)).toBe(true);
    game.pick(0);
    expect(game.sent).toContain('fini');
    expect(game.run).toBeUndefined();
  });

  it('sans relance réglée, elle attend sans rien dire ; une réponse arrête la relance', () => {
    const quiet = play(question({}));
    quiet.wait(200);
    expect(quiet.said.length).toBe(1);
    const game = play(question({ nudge: { after: 10, times: 2, text: 'Alors ?' } }));
    game.wait(11);
    expect(game.last()).toBe('Alors ?');
    game.pick(0);
    game.wait(60);
    expect(game.said.length).toBe(2);
  });

  it('hors réseau, elle ne relance pas ; le compte est sauvé avec la partie', () => {
    const game = play(question({ nudge: { after: 10, times: 2 } }));
    game.at.network = 0;
    game.wait(60);
    expect(game.said.length).toBe(1);
    game.at.network = 3;
    game.wait(11);
    expect(game.said.length).toBe(2);
    game.reload();
    game.wait(60);
    expect(game.said.length).toBe(3);
  });

  it('refuse une relance trop rapide ou sans fin', () => {
    for (const nudge of [{ after: 1, times: 1 }, { after: 10, times: 99 }, { after: 10 }]) expect(() => question({ nudge })).toThrow();
  });
});

describe('modèles de dialogue', () => {
  it('chaque modèle est rangé, a des répliques connues, et tout nœud est atteint', () => {
    expect(new Set(DIALOGUE_TEMPLATES.map(item => item.id)).size).toBe(DIALOGUE_TEMPLATES.length);
    for (const template of DIALOGUE_TEMPLATES) {
      expect(DIALOGUE_MODEL_GROUPS).toHaveProperty(template.group);
      const reached = new Set(['depart']);
      for (const id of reached) for (const next of nodeOuts(template.nodes.find(node => node.id === id)!).flatMap(exitTargets)) reached.add(next);
      expect([...reached].sort(), template.id).toEqual(template.nodes.map(node => node.id).sort());
      for (const node of template.nodes) if (node.kind === 'say' && node.say) expect(ziaKnows(node.say, undefined), node.say).toBe(true);
      for (const who of aiCastIds) expect(dialogueSchema.safeParse(dialogueFromTemplate({ dialogues: [] }, template.id, who)).success, `${template.id} ${who}`).toBe(true);
    }
  });

  it('bonne et mauvaises réponses : une mauvaise revient à la question, la bonne prévient le niveau', () => {
    const game = model('quiz');
    game.pick(1);
    expect(game.last()).toBe('Qu’est-ce qui ouvre cette porte ?');
    game.pick(0);
    expect(game.last()).toBe('(bravo)');
    expect(game.run).toBeUndefined();
  });

  it('devinette : deux indices, puis la solution ; la bonne réponse gagne', () => {
    const game = model('devinette');
    game.write('une porte');
    game.write('un tapis');
    game.write('un robot');
    expect(game.said.map(item => item.text).filter(text => /indice|marches|C’était/.test(text)).length).toBe(3);
    expect(game.last()).toContain('escalier');
    expect(game.run).toBeUndefined();
    const won = model('devinette');
    won.write('un escalier !');
    expect(won.sent).toContain('devinette-trouvee');
  });

  it('indices de plus en plus précis, à la demande', () => {
    const game = model('indices');
    game.pick(0);
    game.wait(42);
    game.pick(0);
    game.wait(42);
    game.pick(0);
    expect(game.last()).toContain('abaisse-le');
    const alone = model('indices');
    alone.pick(1);
    expect(alone.last()).toBe('(hint)');
  });

  it('prendre des nouvelles : elle entend si ça va ou non', () => {
    for (const [text, line] of [['bien !', 'Tant mieux'], ['pas bien du tout', '(comfort)'], ['j’ai peur', '(comfort)'], ['super', 'Tant mieux'], ['les tuyaux', '(chat)']] as const) {
      const game = model('nouvelles');
      game.write(text);
      expect(game.last(), text).toContain(line);
    }
  });

  it('accueil, relance, ton, remerciement : ils vont au bout', () => {
    const welcome = model('accueil');
    welcome.wait(8);
    welcome.pick(0);
    expect(welcome.last()).toContain('caisses');
    const silent = model('relance');
    silent.wait(80);
    expect(silent.said.filter(item => item.text === '(nudge)').length).toBe(3);
    silent.write('oui oui');
    expect(silent.sent).toEqual(['joueur-present']);
    const rude = model('ton');
    rude.pick(2);
    expect([rude.last(), rude.at.affection]).toEqual(['(sulk)', -10]);
    expect(model('remerciement').at.affection).toBe(10);
  });

  it('deux IA se répondent, jamais la même', () => {
    for (const who of aiCastIds) {
      const game = model('duo', who);
      game.wait(30);
      const other = who === 'bleu' ? 'zia' : 'bleu';
      expect(game.said.map(item => item.who)).toEqual([who, other, who, other]);
    }
  });
});

it('Complexe : Bleu relance quand on ne répond pas à sa question, avec ses mots', async () => {
  const { World } = await import('../src/runtime/world');
  const { directValides: direct } = await import('./complexe-kit');
  const world = new World(direct());
  world.dialogues.start('bleu-service');
  for (let t = 0; t < 30 * 24; t++) world.step(0, 0, 1 / 30);
  const nudges = Object.values(CAST_LINES.bleu.nudge).flat();
  expect(world.zia.state.posts.filter(post => post.who === 'bleu' && nudges.includes(post.text ?? '')).length).toBe(1);
});
