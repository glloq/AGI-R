import { aiCast, type AiCastId } from '../../content/ai-cast';
import { consoleFaces } from '../../content/console-faces';
import { DIALOGUE_CHANNELS, speakerOf, type Dialogue } from '../../content/dialogues';
import { ZIA_DIRECTIONS, ZIA_MOODS, type ZiaReply } from '../../content/zia';
import { ziaSays } from '../../content/zia-lines';
import type { Condition, Memory } from '../../content/reactions';
import { startText } from '../../content/spoken-values';
import type { ZiaKeywords } from '../../content/zia-keywords';
import { Dialogues, DIALOGUE_SILENT, type DialogueHost } from '../../runtime/dialogues';
import { answerTyped, remember, type KeywordMemory } from '../../content/zia-answers';
import { mendOf, voiceOf } from './talk-panel';
import { button, h } from './dom';
import { playerPreview } from './player-preview';

/**
 * « Essayer la conversation » (lot DG-3, docs/98, greg 2026-12-17): with no node chosen, the
 * inspector plays the open dialogue as the player would see it — the AI's messages with their
 * channel, the answers as buttons, a text box for a typed question, the waits (real time, with
 * « Passer »), moods, faces and the messages sent to the level's logic. The same runner as the game
 * (runtime/dialogues.ts); nothing of the level changes.
 */
export function mountDialogueTest(dialogue: Dialogue, keywords: ZiaKeywords | undefined, replies?: readonly ZiaReply[], describe: (condition: Condition) => string = () => '', memories?: readonly Memory[]) {
  const log = h('ol', { className: 'dlg-test-log' });
  log.dataset.dlgTestLog = '';
  const answers = h('div', { className: 'dlg-test-answers' });
  answers.dataset.dlgTestAnswers = '';
  const element = h('section', { className: 'dlg-test' });
  // Lot ZIA-NOEUDS-4: the last message as the player sees it (face, colour, channel).
  const screen = h('div', { className: 'dlg-test-screen' });
  screen.dataset.dlgTestScreen = '';
  const truth = h('input', { type: 'checkbox', checked: true });
  truth.dataset.dlgTestTruth = '';
  element.dataset.dlgTest = dialogue.id;
  // ZN-1: with several conditions, the author says which hold; the network of the test is chosen too.
  const conditions = new Map<string, HTMLInputElement>();
  const tests = h('div', { className: 'dlg-test-truths' });
  for (const node of dialogue.nodes) {
    const read = node.kind === 'cases' ? node.cases.map(item => item.if) : (node.kind === 'if' || (node.kind === 'loop' && node.mode !== 'times')) && node.if ? [node.if] : [];
    for (const condition of read) {
      const key = JSON.stringify(condition);
      if (conditions.has(key)) continue;
      const box = h('input', { type: 'checkbox', checked: true });
      box.dataset.dlgTestCondition = String(conditions.size);
      conditions.set(key, box);
      tests.append(h('label', { className: 'term-hint' }, box, ` ${describe(condition)}`));
    }
  }
  if (conditions.size < 2) tests.replaceChildren();
  truth.onchange = () => { for (const box of conditions.values()) box.checked = truth.checked; };
  const network = h('select');
  network.dataset.dlgTestNet = '';
  network.setAttribute('aria-label', 'Réseau de l’essai');
  network.append(new Option('bon réseau', '3'), new Option('réseau faible', '1'), new Option('hors réseau', '0'));
  let runner: Dialogues;
  let time = 0;
  let seq = 0;
  let timer: number | undefined;
  const chosen = new Map<number, number>();
  const asked = new Map<number, { readonly who: AiCastId; readonly choices?: readonly { readonly label: string; readonly send: string }[] | undefined }>();

  const line = (text: string, kind: string, who?: AiCastId) => {
    const item = h('li', { className: `dlg-test-${kind}` });
    if (who) {
      item.style.borderColor = aiCast[who].ink;
      item.append(h('b', { textContent: `${aiCast[who].name} ` }));
    }
    item.append(text);
    log.append(item);
    log.scrollTop = log.scrollHeight;
  };
  const host: DialogueHost = {
    post: (step, channel) => {
      seq++;
      const who = step.who ?? 'zia';
      // Lot IA-5: a typical reply in the voice of who speaks, as in the game.
      // VALEURS-2: the logic does not run here, a memory shows the value it starts with.
      const said = startText(step.text ?? (step.say ? ziaSays(step.say, step.mood ?? 'neutral', seq, replies, step.direction, who)?.text ?? step.say : ''), memories);
      line(`${said}${step.image ? ' 🖼' : ''}`, 'say', who);
      log.lastElementChild!.prepend(h('small', { textContent: `${DIALOGUE_CHANNELS[channel]} · ` }));
      asked.set(seq, { who, choices: step.choices });
      screen.replaceChildren(playerPreview({ who, channel, text: said, mood: step.mood, image: step.image, symbol: step.direction ? ZIA_DIRECTIONS[step.direction].symbol : undefined, choices: step.choices?.map(item => item.label), typed: dialogue.nodes.find(node => node.id === runner.state.runs[0]?.node)?.kind === 'typed' }));
      return seq;
    },
    answered: id => chosen.get(id),
    mood: (who, mood, affection) => line(`${mood ? ZIA_MOODS[mood].label : ''}${affection ? ` ♥ ${affection > 0 ? '+' : ''}${affection}` : ''}`, 'mood', who),
    send: message => line(`→ Orchestrer reçoit « ${message} »`, 'send'),
    // Lot DG-4a: the level's logic is not running here; the author picks the way.
    holds: condition => {
      const yes = conditions.get(JSON.stringify(condition))?.checked ?? truth.checked;
      line(`${describe(condition) || 'Condition'} : ${yes ? 'oui' : 'non'}`, 'mood');
      return yes;
    },
    network: () => Number(network.value),
  };
  const stop = () => { if (timer !== undefined) clearInterval(timer); timer = undefined; };
  let shown = '';
  let memory: KeywordMemory = { heard: {}, seq: 0 };
  const draw = () => {
    const run = runner.state.runs[0];
    const face = runner.state.faces && Object.entries(runner.state.faces).find(([, item]) => item && time < item.until);
    // Redrawn only when the step changes (a text being typed stays).
    const nudging = run?.seq !== undefined;
    const key = JSON.stringify([run?.node, run?.seq, nudging ? undefined : run?.until, face?.[0], face?.[1]?.face]);
    if (key === shown) return;
    shown = key;
    answers.replaceChildren();
    if (!run) {
      stop();
      line('Fin du dialogue.', 'end');
      return;
    }
    const node = dialogue.nodes.find(item => item.id === run.node);
    if (face) answers.append(h('p', { className: 'term-hint', textContent: `Visage : ${consoleFaces[face[1]!.face]?.label ?? face[1]!.face}` }));
    if (node?.kind === 'wait' && run.until !== undefined) {
      answers.append(button(`Passer l’attente (${(run.until - time).toFixed(1)} s)`, () => { time = run.until!; tick(); }, 'Aller à la fin de l’attente', { dlgTestSkip: '' }));
    }
    // REPLIQUES-3: a question that nudges: no need to wait for it here.
    if ((node?.kind === 'choice' || node?.kind === 'typed') && node.nudge && nudging) {
      answers.append(button('Laisser sans réponse', () => { time = Math.max(time, run.until ?? time); tick(); }, `Voir sa relance (après ${node.nudge.after} s)`, { dlgTestNudge: '' }));
    }
    if (node?.kind === 'choice' && run.seq !== undefined) {
      asked.get(run.seq)?.choices?.forEach((item, index) => answers.append(button(item.label, () => {
        line(item.label, 'player');
        if (item.send !== DIALOGUE_SILENT) host.send(item.send);
        chosen.set(run.seq!, index);
        tick();
      }, 'Répondre ainsi', { dlgTestChoice: String(index) })));
    }
    if (node?.kind === 'typed' && run.seq !== undefined) {
      const box = h('input', { type: 'text', placeholder: 'Écrire au téléphone…' });
      box.dataset.dlgTestType = '';
      box.onkeydown = event => {
        if (event.key !== 'Enter' || !box.value.trim()) return;
        line(box.value.trim(), 'player');
        // docs/192: off the subject, her base answers and the question still waits.
        if (!runner.typed(box.value.trim(), time, host)) {
          const who = speakerOf(dialogue, node);
          const answer = answerTyped(keywords, box.value.trim(), memory, undefined, who, voiceOf(who), mendOf(keywords));
          memory = remember(memory, answer);
          host.post({ do: 'zia', ...(answer.text !== undefined ? { text: answer.text } : { say: answer.say! }), who, ...(answer.mood ? { mood: answer.mood } : {}) }, 'phone');
          box.value = '';
        }
        tick();
      };
      answers.append(box);
    }
  };
  const tick = () => {
    if (!element.isConnected && timer !== undefined) { stop(); return; }
    runner.step(time, host);
    draw();
  };
  const restart = () => {
    stop();
    log.replaceChildren();
    screen.replaceChildren();
    chosen.clear();
    asked.clear();
    seq = 0;
    time = 0;
    shown = '';
    memory = { heard: {}, seq: 0 };
    runner = new Dialogues([dialogue], keywords);
    runner.start(dialogue.id);
    tick();
    if (runner.active) timer = window.setInterval(() => { time += 0.1; tick(); }, 100);
  };
  element.append(
    h('h4', { textContent: 'Essayer la conversation' }),
    h('p', { className: 'term-hint', textContent: 'Le dialogue joué comme en jeu, avec un bon réseau. Rien du niveau ne change.' }),
    screen, log, answers,
    ...(dialogue.nodes.some(node => node.kind === 'net') ? [h('label', { className: 'term-hint' }, 'Réseau : ', network)] : []),
    tests,
    h('label', { className: 'term-hint' }, truth, ' Les conditions sont vraies (sinon : « non »)'),
    button('Recommencer', restart, 'Rejouer le dialogue depuis le départ', { dlgTestRestart: '' }));
  restart();
  return { element, stop };
}
